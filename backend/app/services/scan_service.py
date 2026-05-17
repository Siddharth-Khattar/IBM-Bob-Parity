# ABOUTME: Scan orchestration service managing scan lifecycle, artifact ingestion, and SSE event emission.
# ABOUTME: Maintains a module-level queue registry for in-process scan-to-SSE bridging (safe: single Uvicorn worker).

from __future__ import annotations

import asyncio
import time
import uuid
from collections.abc import Awaitable, Callable
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.repository import Repository
from app.db.models.scan import Scan, ScanStatus
from app.db.models.scan_event import ScanEvent
from app.db.models.scan_source_attempt import ScanSourceAttempt, ScanSourceAttemptStatus
from app.db.models.source_artifact import SourceArtifact
from app.logging import get_logger
from app.services.repo_service import get_vcs_adapter
from app.services.source_capabilities import get_source_capability
from app.vcs.adapter import ArtifactPayload, SourceType

_logger = get_logger("app.services.scan_service")

# ─────────────────────────────────────────────────────────────────────────────
# Queue registry: per-scan asyncio.Queue bridging background task to SSE generator.
# Safe for single Uvicorn worker; not safe for multi-worker deployments.
# ─────────────────────────────────────────────────────────────────────────────

_SENTINEL: object = object()
"""Signals stream end to the SSE generator in Plan 02-02."""

_active_scan_queues: dict[str, asyncio.Queue[object]] = {}

SourceFetcher = Callable[[str, str, str | None, int], Awaitable[list[ArtifactPayload]]]


def register_scan_queue(scan_id: str) -> asyncio.Queue[object]:
    """Create and register a per-scan queue. MUST be called before asyncio.create_task.

    This ordering prevents the race condition where the SSE endpoint connects
    before the queue exists (RESEARCH.md Pitfall 1).
    """
    q: asyncio.Queue[object] = asyncio.Queue(maxsize=50)
    _active_scan_queues[scan_id] = q
    return q


def get_scan_queue(scan_id: str) -> asyncio.Queue[object] | None:
    """Return the active queue for a scan, or None if the scan is not streaming."""
    return _active_scan_queues.get(scan_id)


def deregister_scan_queue(scan_id: str) -> None:
    """Remove a scan queue from the registry after the scan completes."""
    _active_scan_queues.pop(scan_id, None)


# ─────────────────────────────────────────────────────────────────────────────
# Depth preset limits (D-01, D-02, D-03)
# Global depth: one preset controls limits for ALL source types.
# ─────────────────────────────────────────────────────────────────────────────

_DEPTH_LIMITS: dict[str, dict[str, int]] = {
    "quick": {
        "code": 20,
        "pull_requests": 20,
        "reviews": 20,
        "issues": 20,
        "commits": 30,
        "wiki": 10,
        "pipelines": 10,
    },
    "standard": {
        "code": 50,
        "pull_requests": 50,
        "reviews": 50,
        "issues": 50,
        "commits": 75,
        "wiki": 25,
        "pipelines": 25,
    },
    "deep": {
        "code": 100,
        "pull_requests": 100,
        "reviews": 100,
        "issues": 100,
        "commits": 150,
        "wiki": 50,
        "pipelines": 50,
    },
}


def _get_limit(preset: str, source_type: str) -> int:
    """Resolve the fetch limit for a source type given a depth preset.

    Falls back to "quick" limits if preset is unknown, and to 20 if
    the source_type is not explicitly configured in the preset dict.
    """
    preset_limits = _DEPTH_LIMITS.get(preset, _DEPTH_LIMITS["quick"])
    return preset_limits.get(source_type, 20)


# ─────────────────────────────────────────────────────────────────────────────
# Scan creation
# ─────────────────────────────────────────────────────��───────────────────────


async def create_scan(
    db: AsyncSession,
    repository_id: uuid.UUID,
    source_types: list[str],
    depth_preset: str = "standard",
) -> Scan:
    """Persist a new Scan row with PENDING status. Returns the flushed Scan instance."""
    scan = Scan(
        repository_id=repository_id,
        source_types=source_types,
        status=ScanStatus.PENDING,
        depth_preset=depth_preset,
    )
    db.add(scan)
    await db.flush()

    for source_type in source_types:
        db.add(
            ScanSourceAttempt(
                scan_id=scan.id,
                source_type=source_type,
                status=ScanSourceAttemptStatus.WAITING.value,
            )
        )
    await db.flush()

    _logger.info("scan_created", scan_id=str(scan.id), repository_id=str(repository_id), depth_preset=depth_preset)
    return scan


async def _load_source_attempts(db: AsyncSession, scan_id: uuid.UUID) -> dict[str, ScanSourceAttempt]:
    result = await db.execute(
        select(ScanSourceAttempt).where(ScanSourceAttempt.scan_id == scan_id).order_by(ScanSourceAttempt.created_at)
    )
    return {attempt.source_type: attempt for attempt in result.scalars().all()}


async def _get_or_create_source_attempt(
    db: AsyncSession,
    attempts: dict[str, ScanSourceAttempt],
    scan_id: uuid.UUID,
    source_type: str,
) -> ScanSourceAttempt:
    attempt = attempts.get(source_type)
    if attempt is not None:
        return attempt

    attempt = ScanSourceAttempt(
        scan_id=scan_id,
        source_type=source_type,
        status=ScanSourceAttemptStatus.WAITING.value,
    )
    db.add(attempt)
    await db.flush()
    attempts[source_type] = attempt
    return attempt


async def _mark_attempt_fetching(
    db: AsyncSession,
    attempt: ScanSourceAttempt,
    artifacts_expected: int,
) -> None:
    attempt.status = ScanSourceAttemptStatus.FETCHING.value
    attempt.artifacts_expected = artifacts_expected
    attempt.artifacts_fetched = 0
    attempt.latest_error = None
    attempt.started_at = datetime.now(UTC)
    attempt.completed_at = None
    db.add(attempt)
    await db.flush()


async def _mark_attempt_finished(
    db: AsyncSession,
    attempt: ScanSourceAttempt,
    status: ScanSourceAttemptStatus,
    *,
    artifacts_fetched: int = 0,
    latest_error: str | None = None,
) -> None:
    attempt.status = status.value
    attempt.artifacts_fetched = artifacts_fetched
    attempt.latest_error = latest_error
    attempt.completed_at = datetime.now(UTC)
    db.add(attempt)
    await db.flush()


async def _call_fetcher(
    fetcher: SourceFetcher,
    owner: str,
    repo: str,
    access_token: str | None,
    limit: int,
) -> list[ArtifactPayload]:
    return await fetcher(owner, repo, access_token, limit)


# ─────────────────────────────────────────────────────────────────────────────
# Event emission helpers
# ─────────────────────────────────────────────────────────────────────────────


async def _emit_event(
    db: AsyncSession,
    queue: asyncio.Queue[object],
    scan_id: uuid.UUID,
    event_type: str,
    payload: dict[str, Any],
) -> None:
    """Dual-write an event: INSERT into scan_events (flush to get BIGSERIAL id), then enqueue for SSE."""
    event = ScanEvent(scan_id=scan_id, event_type=event_type, payload=payload)
    db.add(event)
    await db.flush()

    try:
        queue.put_nowait({"event_type": event_type, "payload": payload, "event_id": event.id})
    except asyncio.QueueFull:
        _logger.warning(
            "scan_event_queue_full",
            scan_id=str(scan_id),
            event_type=event_type,
            event_id=event.id,
        )

    _logger.debug("scan_event_emitted", scan_id=str(scan_id), event_type=event_type, event_id=event.id)


async def _heartbeat_loop(
    db: AsyncSession,
    queue: asyncio.Queue[object],
    scan_id: uuid.UUID,
    stop_event: asyncio.Event,
) -> None:
    """Emit heartbeat events every 15 seconds until stop_event is set.

    Runs as asyncio.create_task inside run_scan, so a single VCS fetcher() call
    that blocks for >15s still emits a heartbeat (D-12).
    """
    while not stop_event.is_set():
        await asyncio.sleep(15)
        if not stop_event.is_set():
            await _emit_event(db, queue, scan_id, "heartbeat", {})


# ─────────────────────────────────────────────────────────────────────────────
# Background scan task
# ─────────────────────────────────────────────────────────────────────────────


async def run_scan(
    scan_id: str,
    repository_id: str,
    source_types: list[str],
    depth_preset: str,
    access_token: str | None,
    queue: asyncio.Queue[object],
) -> None:
    """Background task: fetch artifacts per source type, emit SSE events, persist results.

    Opens its own AsyncSession from _session_factory (not a request-scoped session)
    to avoid the stale-session pitfall (RESEARCH.md Pitfall 2).
    """
    from app.db.session import _session_factory

    if _session_factory is None:
        _logger.error("run_scan_no_session_factory", scan_id=scan_id)
        await queue.put(_SENTINEL)
        deregister_scan_queue(scan_id)
        return

    _stop_heartbeat = asyncio.Event()
    _heartbeat_task: asyncio.Task[None] | None = None

    async with _session_factory() as db:
        try:
            scan = await db.get(Scan, uuid.UUID(scan_id))
            if scan is None:
                _logger.error("run_scan_scan_not_found", scan_id=scan_id)
                return

            repository = await db.get(Repository, uuid.UUID(repository_id))
            if repository is None:
                _logger.error("run_scan_repository_not_found", repository_id=repository_id)
                return

            scan.status = ScanStatus.PENDING
            db.add(scan)

            # Get expected counts for progress reporting (D-10)
            adapter = get_vcs_adapter(repository.provider, access_token)
            expected_counts: dict[str, int] = {}
            try:
                raw_counts = await adapter.get_artifact_counts(repository.owner, repository.name, access_token)
                expected_counts = {st.value: count for st, count in raw_counts.items()}
            except Exception:
                _logger.warning("run_scan_counts_unavailable", scan_id=scan_id)

            succeeded: list[str] = []
            failed: list[str] = []
            unsupported: list[str] = []
            total_count = 0
            start_time = time.monotonic()
            source_attempts = await _load_source_attempts(db, scan.id)

            # Start heartbeat coroutine (D-12): fires every 15s independently of fetcher duration
            _heartbeat_task = asyncio.create_task(_heartbeat_loop(db, queue, scan.id, _stop_heartbeat))

            # Build fetch map for source types that have fetchers
            fetch_map: dict[str, SourceFetcher] = {
                SourceType.CODE.value: adapter.fetch_code,
                SourceType.PULL_REQUESTS.value: adapter.fetch_pull_requests,
                SourceType.REVIEWS.value: adapter.fetch_reviews,
                SourceType.ISSUES.value: adapter.fetch_issues,
                SourceType.COMMITS.value: adapter.fetch_commits,
                SourceType.WIKI.value: adapter.fetch_wiki,
                SourceType.PIPELINES.value: adapter.fetch_pipelines,
            }

            for source_type in source_types:
                attempt = await _get_or_create_source_attempt(db, source_attempts, scan.id, source_type)
                capability = get_source_capability(source_type)
                fetcher = fetch_map.get(source_type)
                if capability is None:
                    reason = "Unknown source type."
                    await _mark_attempt_finished(
                        db,
                        attempt,
                        ScanSourceAttemptStatus.SKIPPED,
                        latest_error=reason,
                    )
                    await _emit_event(
                        db,
                        queue,
                        scan.id,
                        "source_skipped",
                        {"source_type": source_type, "error_message": reason, "status": "skipped"},
                    )
                    unsupported.append(source_type)
                    continue

                if fetcher is None:
                    reason = capability.reason_for_provider(repository.provider) or "Source type is not supported."
                    await _mark_attempt_finished(
                        db,
                        attempt,
                        ScanSourceAttemptStatus.UNSUPPORTED,
                        latest_error=reason,
                    )
                    await _emit_event(
                        db,
                        queue,
                        scan.id,
                        "source_unsupported",
                        {"source_type": source_type, "error_message": reason, "status": "unsupported"},
                    )
                    unsupported.append(source_type)
                    continue

                expected_count = expected_counts.get(source_type, 0)
                await _mark_attempt_fetching(db, attempt, expected_count)

                # Emit source_fetching event (D-09)
                await _emit_event(
                    db,
                    queue,
                    scan.id,
                    "source_fetching",
                    {
                        "source_type": source_type,
                        "artifacts_expected": expected_count,
                        "artifacts_fetched": 0,
                        "status": ScanSourceAttemptStatus.FETCHING.value,
                    },
                )

                try:
                    limit = _get_limit(depth_preset, source_type)
                    payloads = await _call_fetcher(fetcher, repository.owner, repository.name, access_token, limit)
                except Exception as e:
                    # D-05: skip failed source types, log, continue
                    _logger.exception(
                        "fetch_failed",
                        source_type=source_type,
                        scan_id=scan_id,
                        repo=f"{repository.owner}/{repository.name}",
                    )
                    error_message = str(e)[:200]
                    await _mark_attempt_finished(
                        db,
                        attempt,
                        ScanSourceAttemptStatus.FAILED,
                        latest_error=error_message,
                    )
                    await _emit_event(
                        db,
                        queue,
                        scan.id,
                        "source_failed",
                        {
                            "source_type": source_type,
                            "error_message": error_message,
                            "status": ScanSourceAttemptStatus.FAILED.value,
                        },
                    )
                    failed.append(source_type)
                    continue

                # Persist artifacts
                for payload in payloads:
                    artifact = SourceArtifact(
                        scan_id=scan.id,
                        repository_id=repository.id,
                        provider=payload.provider,
                        source_type=payload.source_type,
                        external_id=payload.external_id,
                        url=payload.url,
                        content_hash=payload.content_hash,
                        payload=payload.content,
                    )
                    db.add(artifact)

                await db.flush()
                total_count += len(payloads)
                succeeded.append(source_type)
                attempt_status = (
                    ScanSourceAttemptStatus.EMPTY if len(payloads) == 0 else ScanSourceAttemptStatus.COMPLETE
                )
                await _mark_attempt_finished(
                    db,
                    attempt,
                    attempt_status,
                    artifacts_fetched=len(payloads),
                )

                # Emit source_complete event (D-09, D-10)
                await _emit_event(
                    db,
                    queue,
                    scan.id,
                    "source_complete",
                    {
                        "source_type": source_type,
                        "artifacts_fetched": len(payloads),
                        "artifacts_expected": expected_count,
                        "status": attempt_status.value,
                    },
                )

                _logger.info(
                    "ingested_source_type",
                    source_type=source_type,
                    count=len(payloads),
                    scan_id=str(scan.id),
                )

            # Determine final status (D-08)
            unsuccessful_count = len(failed) + len(unsupported)
            if not succeeded and unsuccessful_count:
                final_status = ScanStatus.FAILED
            elif unsuccessful_count:
                final_status = ScanStatus.PARTIAL
            else:
                final_status = ScanStatus.COMPLETED

            scan.status = final_status
            scan.artifact_count = total_count
            scan.completed_at = datetime.now(UTC)
            db.add(scan)

            duration = time.monotonic() - start_time
            await _emit_event(
                db,
                queue,
                scan.id,
                "scan_complete",
                {
                    "status": final_status,
                    "total_artifacts": total_count,
                    "succeeded_count": len(succeeded),
                    "failed_count": unsuccessful_count,
                    "duration_seconds": round(duration, 2),
                },
            )

            await db.commit()
            _logger.info(
                "scan_completed",
                scan_id=str(scan.id),
                status=final_status,
                total_artifacts=total_count,
                duration_seconds=round(duration, 2),
            )

            # Auto-trigger extraction for successful or partial scans (D-03, D-16)
            if final_status in (ScanStatus.COMPLETED, ScanStatus.PARTIAL):
                from app.services.extraction_service import run_extraction

                await run_extraction(scan_id=scan_id, repository_id=repository_id, queue=queue)

        except Exception:
            await db.rollback()
            _logger.exception("run_scan_unhandled_error", scan_id=scan_id)
            raise
        finally:
            # Stop heartbeat first, then signal stream end, then deregister.
            # Sentinel and deregister run AFTER extraction completes (extraction uses the same queue).
            _stop_heartbeat.set()
            if _heartbeat_task is not None:
                _heartbeat_task.cancel()
                await asyncio.gather(_heartbeat_task, return_exceptions=True)
            await queue.put(_SENTINEL)
            deregister_scan_queue(scan_id)


# ─────────────────────────────────────────────────────────────────────────────
# Legacy synchronous ingestion (kept for backward compatibility until Plan 02-02
# removes the call from scans.py router)
# ─────────────────────────────────────────────────────────────────────────────


async def ingest_artifacts(
    db: AsyncSession,
    scan: Scan,
    repository: Repository,
    source_types: list[str],
    access_token: str | None,
) -> int:
    """Fetch artifacts from VCS for each requested source type and persist them.

    Updates the Scan row with final artifact_count, status, and completed_at.
    Returns total artifact count. Never calls db.commit().

    NOTE: Legacy function retained for the existing POST /scans synchronous path.
    Plan 02-02 replaces calls to this with the async run_scan background task.
    """
    adapter = get_vcs_adapter(repository.provider, access_token)
    total_count = 0

    fetch_map: dict[str, SourceFetcher] = {
        SourceType.CODE.value: adapter.fetch_code,
        SourceType.PULL_REQUESTS.value: adapter.fetch_pull_requests,
        SourceType.REVIEWS.value: adapter.fetch_reviews,
        SourceType.ISSUES.value: adapter.fetch_issues,
        SourceType.COMMITS.value: adapter.fetch_commits,
        SourceType.WIKI.value: adapter.fetch_wiki,
        SourceType.PIPELINES.value: adapter.fetch_pipelines,
    }

    for source_type in source_types:
        fetcher = fetch_map.get(source_type)
        if fetcher is None:
            _logger.debug("skipping_source_type", source_type=source_type)
            continue

        try:
            limit = _get_limit("standard", source_type)
            payloads = await fetcher(repository.owner, repository.name, access_token, limit)
        except Exception:
            _logger.exception("fetch_failed", source_type=source_type, repo=f"{repository.owner}/{repository.name}")
            continue

        for payload in payloads:
            artifact = SourceArtifact(
                scan_id=scan.id,
                repository_id=repository.id,
                provider=payload.provider,
                source_type=payload.source_type,
                external_id=payload.external_id,
                url=payload.url,
                content_hash=payload.content_hash,
                payload=payload.content,
            )
            db.add(artifact)

        await db.flush()
        total_count += len(payloads)
        _logger.info(
            "ingested_source_type",
            source_type=source_type,
            count=len(payloads),
            scan_id=str(scan.id),
        )

    scan.artifact_count = total_count
    scan.status = ScanStatus.COMPLETED
    scan.completed_at = datetime.now(UTC)
    db.add(scan)
    await db.flush()

    _logger.info("scan_completed", scan_id=str(scan.id), total_artifacts=total_count)
    return total_count
