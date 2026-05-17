# ABOUTME: Top-level extraction orchestration service triggered after scan completion.
# ABOUTME: Coordinates agents via dispatcher, merges results, persists memories, and emits SSE events.

from __future__ import annotations

import asyncio
import uuid
from datetime import UTC, datetime
from typing import TYPE_CHECKING, Any

from sqlalchemy import select

from app.config import get_settings
from app.db.models.extraction_run import ExtractionRun
from app.db.models.memory import Memory
from app.db.models.scan_event import ScanEvent
from app.db.models.source_artifact import FetchStatus, SourceArtifact
from app.extraction.agents import ALL_AGENTS
from app.extraction.dispatcher import dispatch_extraction
from app.extraction.llm.factory import create_llm_provider
from app.extraction.llm.protocol import LLMProviderError
from app.extraction.merger import merge_and_persist
from app.extraction.reconciler import activate_survivors, reconcile_fuzzy_duplicates
from app.logging import get_logger

if TYPE_CHECKING:
    from sqlalchemy.ext.asyncio import AsyncSession

_logger = get_logger("app.services.extraction_service")


async def _emit_event(
    db: AsyncSession,
    queue: asyncio.Queue[object],
    scan_id: uuid.UUID,
    event_type: str,
    payload: dict[str, Any],
) -> None:
    """Dual-write an event: persist to scan_events, then enqueue for SSE stream."""
    event = ScanEvent(scan_id=scan_id, event_type=event_type, payload=payload)
    db.add(event)
    await db.flush()

    try:
        queue.put_nowait({"event_type": event_type, "payload": payload, "event_id": event.id})
    except asyncio.QueueFull:
        _logger.warning(
            "extraction_event_queue_full",
            scan_id=str(scan_id),
            event_type=event_type,
            event_id=event.id,
        )


async def run_extraction(
    scan_id: str,
    repository_id: str,
    queue: asyncio.Queue[object],
) -> None:
    """Run the full extraction pipeline for a completed scan.

    Opens its own AsyncSession from _session_factory (same pattern as run_scan).
    Steps:
    1. Load healthy artifacts (fetch_status='ok')
    2. Create LLM provider
    3. Create ExtractionRun rows per agent
    4. Dispatch all agents concurrently
    5. Merge and persist deduplicated memories
    6. Emit SSE events throughout the lifecycle
    """
    from app.db.session import _session_factory

    if _session_factory is None:
        _logger.error("run_extraction_no_session_factory", scan_id=scan_id)
        return

    scan_uuid = uuid.UUID(scan_id)
    repo_uuid = uuid.UUID(repository_id)

    async with _session_factory() as db:
        try:
            # Step 1: Load artifacts with healthy fetch status (D-08, Pitfall 6)
            stmt = select(SourceArtifact).where(
                SourceArtifact.scan_id == scan_uuid,
                SourceArtifact.fetch_status == FetchStatus.OK,
            )
            result = await db.execute(stmt)
            artifacts = list(result.scalars().all())

            if not artifacts:
                _logger.info("run_extraction_no_artifacts", scan_id=scan_id)
                await _emit_event(db, queue, scan_uuid, "extraction_completed", {"total_memories": 0})
                await db.commit()
                return

            # Step 2: Emit extraction_started
            await _emit_event(
                db,
                queue,
                scan_uuid,
                "extraction_started",
                {"agent_count": len(ALL_AGENTS), "artifact_count": len(artifacts)},
            )

            # Step 3: Create LLM provider
            settings = get_settings()
            provider = create_llm_provider(settings)

            # Step 4: Create ExtractionRun rows for each agent and emit agent_started events
            extraction_runs: dict[str, uuid.UUID] = {}
            for agent_cls in ALL_AGENTS:
                run = ExtractionRun(
                    scan_id=scan_uuid,
                    agent_type=agent_cls.agent_type,
                    started_at=datetime.now(UTC),
                )
                db.add(run)
                await db.flush()
                extraction_runs[agent_cls.agent_type] = run.id

                await _emit_event(
                    db,
                    queue,
                    scan_uuid,
                    "agent_started",
                    {"agent_type": agent_cls.agent_type},
                )

            await db.commit()

            # Step 5: Dispatch all agents concurrently
            agent_results = await dispatch_extraction(artifacts, provider)

            # Step 6: Update ExtractionRun records and emit agent_completed events
            for agent_cls in ALL_AGENTS:
                agent_type = agent_cls.agent_type
                run_id = extraction_runs[agent_type]
                run = await db.get(ExtractionRun, run_id)
                if run is None:
                    continue

                memories = agent_results.get(agent_type)
                if memories is not None:
                    run.completed_at = datetime.now(UTC)
                    run.memories_produced = len(memories)
                    # Token tracking: instantiate a fresh agent to get approximate token count
                    # (dispatch creates its own instances, so we estimate from result count)
                    db.add(run)

                    await _emit_event(
                        db,
                        queue,
                        scan_uuid,
                        "agent_completed",
                        {"agent_type": agent_type, "memory_count": len(memories)},
                    )
                else:
                    # Agent failed
                    run.completed_at = datetime.now(UTC)
                    run.error_message = "Agent failed during extraction"
                    db.add(run)

                    await _emit_event(
                        db,
                        queue,
                        scan_uuid,
                        "agent_completed",
                        {"agent_type": agent_type, "memory_count": 0, "error": True},
                    )

            # Step 7: Build artifact map for health validation in merge step
            artifact_map: dict[str, SourceArtifact] = {str(a.id): a for a in artifacts}

            # Step 8: Merge, deduplicate, and persist
            persisted: list[Memory] = await merge_and_persist(
                agent_results=agent_results,
                scan_id=scan_uuid,
                repository_id=repo_uuid,
                extraction_runs=extraction_runs,
                db=db,
                artifact_map=artifact_map,
            )

            await db.commit()

            # Step 8.5: Reconcile fuzzy duplicates then activate survivors
            reconciled_count = await reconcile_fuzzy_duplicates(scan_uuid, db)
            activated_count = await activate_survivors(scan_uuid, db)
            await db.commit()

            # Step 9: Emit extraction_completed
            await _emit_event(
                db,
                queue,
                scan_uuid,
                "extraction_completed",
                {
                    "total_memories": len(persisted),
                    "reconciled_count": reconciled_count,
                    "activated_count": activated_count,
                },
            )
            await db.commit()

            _logger.info(
                "extraction_completed",
                scan_id=scan_id,
                total_memories=len(persisted),
                agents_succeeded=len(agent_results),
            )

        except Exception as exc:
            await db.rollback()
            _logger.exception("run_extraction_unhandled_error", scan_id=scan_id)
            error_payload = _build_failure_payload(exc)
            try:
                async with _session_factory() as err_db:
                    await _emit_event(
                        err_db,
                        queue,
                        scan_uuid,
                        "extraction_failed",
                        error_payload,
                    )
                    await err_db.commit()
            except Exception:
                _logger.exception("run_extraction_error_event_failed", scan_id=scan_id)


def _build_failure_payload(exc: Exception) -> dict[str, str]:
    """Build a user-visible but non-secret extraction failure payload."""
    if isinstance(exc, LLMProviderError):
        return {"error_type": exc.kind, "error_message": str(exc)[:300]}
    return {"error_type": "unexpected", "error_message": "Extraction failed unexpectedly."}
