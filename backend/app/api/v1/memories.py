# ABOUTME: REST endpoints for memory retrieval and curation with provenance and session-scoped access.
# ABOUTME: GET /memories (list), GET /memories/{id} (detail), POST /memories/{id}/actions (curation).

from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import BrowserSessionDep, DbSession
from app.db.models.extraction_run import ExtractionRun
from app.db.models.memory import Memory
from app.db.models.repository import Repository
from app.db.models.scan import Scan
from app.schemas.memory import EvidenceSpanRead, MemoryAction, MemoryDetailRead, MemoryRead
from app.services.memory_curation import InvalidTransitionError, apply_action, get_memory_for_session

router = APIRouter(prefix="/memories", tags=["memories"])


# ─────────────────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────────────────


async def _assert_scan_ownership(db: AsyncSession, scan_id: uuid.UUID, session_id: uuid.UUID) -> None:
    """Verify the scan belongs to the caller's session; raise 404 otherwise."""
    result = await db.execute(
        select(Scan.id)
        .join(Scan.repository)
        .where(
            Scan.id == scan_id,
            Repository.session_id == session_id,
        )
    )
    if result.scalar_one_or_none() is None:
        raise HTTPException(status_code=404, detail="Scan not found.")


# ─────────────────────────────────────────────────────────────────────────────
# Endpoints
# ─────────────────────────────────────────────────────────────────────────────


@router.get(
    "",
    response_model=list[MemoryRead],
    operation_id="listMemories",
)
async def list_memories(
    db: DbSession,
    browser_session: BrowserSessionDep,
    scan_id: Annotated[uuid.UUID, Query(description="Filter memories by scan ID")],
    confidence_level: Annotated[str | None, Query(description="Filter by confidence level (high, medium, low)")] = None,
    memory_type: Annotated[str | None, Query(description="Filter by memory type")] = None,
) -> list[MemoryRead]:
    """List memories for a scan, joined with ExtractionRun to expose agent_type."""
    await _assert_scan_ownership(db, scan_id, browser_session.id)

    stmt = (
        select(
            Memory.id,
            Memory.memory_type,
            Memory.subtype,
            Memory.title,
            Memory.summary,
            Memory.status,
            Memory.confidence_level,
            ExtractionRun.agent_type,
            Memory.created_at,
        )
        .join(ExtractionRun, Memory.extraction_run_id == ExtractionRun.id)
        .where(Memory.scan_id == scan_id)
        .order_by(Memory.created_at.desc())
    )

    if confidence_level is not None:
        stmt = stmt.where(Memory.confidence_level == confidence_level)
    if memory_type is not None:
        stmt = stmt.where(Memory.memory_type == memory_type)

    result = await db.execute(stmt)
    rows = result.all()

    return [
        MemoryRead(
            id=row.id,
            memory_type=row.memory_type,
            subtype=row.subtype,
            title=row.title,
            summary=row.summary,
            status=row.status,
            confidence_level=row.confidence_level,
            agent_type=row.agent_type,
            created_at=row.created_at,
        )
        for row in rows
    ]


@router.get(
    "/{memory_id}",
    response_model=MemoryDetailRead,
    operation_id="getMemoryDetail",
)
async def get_memory_detail(
    memory_id: uuid.UUID,
    db: DbSession,
    browser_session: BrowserSessionDep,
) -> MemoryDetailRead:
    """Return full memory detail including evidence spans and provenance."""
    # Load memory with extraction run for agent_type
    result = await db.execute(
        select(Memory, ExtractionRun.agent_type)
        .join(ExtractionRun, Memory.extraction_run_id == ExtractionRun.id)
        .join(Scan, Memory.scan_id == Scan.id)
        .join(Repository, Scan.repository_id == Repository.id)
        .where(
            Memory.id == memory_id,
            Repository.session_id == browser_session.id,
        )
    )
    row = result.one_or_none()
    if row is None:
        raise HTTPException(status_code=404, detail="Memory not found.")

    memory: Memory = row[0]
    agent_type: str = row[1]

    # Extract evidence spans and rationale from JSONB payload
    payload = memory.payload or {}
    raw_spans = payload.get("evidence_spans", [])
    evidence_spans = [
        EvidenceSpanRead(
            artifact_id=span.get("artifact_id", ""),
            field_path=span.get("field_path", ""),
            start_offset=span.get("start_offset", 0),
            end_offset=span.get("end_offset", 0),
            snippet=span.get("snippet", ""),
        )
        for span in raw_spans
        if isinstance(span, dict)
    ]
    rationale = payload.get("rationale", "")
    source_artifact_ids = list({span.artifact_id for span in evidence_spans})

    return MemoryDetailRead(
        id=memory.id,
        memory_type=memory.memory_type,
        subtype=memory.subtype,
        title=memory.title,
        summary=memory.summary,
        status=memory.status,
        confidence_level=memory.confidence_level,
        agent_type=agent_type,
        confidence_reasoning=memory.confidence_reasoning,
        rationale=rationale,
        evidence_spans=evidence_spans,
        source_artifact_ids=source_artifact_ids,
        extraction_run_id=memory.extraction_run_id,
        scan_id=memory.scan_id,
        repository_id=memory.repository_id,
        created_at=memory.created_at,
    )


@router.post(
    "/{memory_id}/actions",
    response_model=MemoryRead,
    operation_id="applyMemoryAction",
    status_code=200,
)
async def apply_memory_action(
    memory_id: uuid.UUID,
    action: MemoryAction,
    db: DbSession,
    browser_session: BrowserSessionDep,
) -> MemoryRead:
    """Apply a curation action to a memory. Returns 409 on invalid state transition."""
    memory = await get_memory_for_session(memory_id, browser_session.id, db)
    if memory is None:
        raise HTTPException(status_code=404, detail="Memory not found.")

    try:
        updated = await apply_action(memory, action, db)
    except InvalidTransitionError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc

    await db.commit()

    # Fetch agent_type for the response DTO
    run_result = await db.execute(select(ExtractionRun.agent_type).where(ExtractionRun.id == updated.extraction_run_id))
    agent_type = run_result.scalar_one_or_none() or ""

    return MemoryRead(
        id=updated.id,
        memory_type=updated.memory_type,
        subtype=updated.subtype,
        title=updated.title,
        summary=updated.summary,
        status=updated.status,
        confidence_level=updated.confidence_level,
        agent_type=agent_type,
        created_at=updated.created_at,
    )
