# ABOUTME: REST endpoints for memory retrieval and curation with provenance and session-scoped access.
# ABOUTME: GET /memories (list), POST /memories/bulk-actions, GET /memories/{id}, POST /memories/{id}/actions.

from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import BrowserSessionDep, DbSession
from app.db.models.extraction_run import ExtractionRun
from app.db.models.memory import Memory
from app.db.models.repository import Repository
from app.db.models.scan import Scan
from app.schemas.memory import (
    BulkActionRequest,
    BulkActionResponse,
    BulkActionResult,
    EvidenceSpanRead,
    MemoryAction,
    MemoryDetailRead,
    MemoryRead,
)
from app.services.memory_curation import (
    InvalidTransitionError,
    apply_action,
    bulk_apply_actions,
    get_memory_for_session,
)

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
    status: Annotated[str | None, Query(description="Filter by memory status")] = None,
    search: Annotated[str | None, Query(description="Full-text search across title, summary, and reasoning")] = None,
    limit: Annotated[int, Query(ge=1, le=200, description="Max results to return")] = 50,
    offset: Annotated[int, Query(ge=0, description="Number of results to skip")] = 0,
) -> list[MemoryRead]:
    """List memories for a scan with optional filtering, search, and pagination."""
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
    )

    # Apply filters first
    if confidence_level is not None:
        stmt = stmt.where(Memory.confidence_level == confidence_level)
    if memory_type is not None:
        stmt = stmt.where(Memory.memory_type == memory_type)
    if status is not None:
        stmt = stmt.where(Memory.status == status)

    # Apply search with dialect branching
    if search is not None and search.strip():
        query_term = search.strip()
        dialect_name = db.bind.dialect.name if db.bind else ""

        if dialect_name == "postgresql":
            # pg_trgm similarity with confidence-weighted ranking
            # Confidence weight multipliers: high=1.5, medium=1.0, low=0.7
            stmt = stmt.where(text("similarity(memories.search_vector, :q) > 0.3").bindparams(q=query_term))
            stmt = stmt.order_by(
                text(
                    "similarity(memories.search_vector, :q) * "
                    "CASE memories.confidence_level "
                    "  WHEN 'high' THEN 1.5 "
                    "  WHEN 'medium' THEN 1.0 "
                    "  ELSE 0.7 "
                    "END DESC"
                ).bindparams(q=query_term)
            )
        else:
            # SQLite fallback: LIKE on title/summary/confidence_reasoning
            like_term = f"%{query_term}%"
            stmt = stmt.where(
                Memory.title.ilike(like_term)
                | Memory.summary.ilike(like_term)
                | Memory.confidence_reasoning.ilike(like_term)
            )
            stmt = stmt.order_by(Memory.created_at.desc())
    else:
        stmt = stmt.order_by(Memory.created_at.desc())

    # Pagination
    stmt = stmt.limit(limit).offset(offset)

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


@router.post(
    "/bulk-actions",
    response_model=BulkActionResponse,
    operation_id="bulkApplyMemoryActions",
    status_code=200,
)
async def bulk_apply_memory_actions(
    body: BulkActionRequest,
    db: DbSession,
    browser_session: BrowserSessionDep,
) -> BulkActionResponse:
    """Apply a curation action to multiple memories. Returns partial-success semantics (always 200)."""
    outcomes = await bulk_apply_actions(body.memory_ids, body.action, browser_session.id, db)
    await db.commit()

    # Build per-item results with agent_type lookups for successful items
    results: list[BulkActionResult] = []
    for mid, memory, error in outcomes:
        if memory is not None:
            run_result = await db.execute(
                select(ExtractionRun.agent_type).where(ExtractionRun.id == memory.extraction_run_id)
            )
            agent_type = run_result.scalar_one_or_none() or ""
            results.append(
                BulkActionResult(
                    memory_id=mid,
                    success=True,
                    memory=MemoryRead(
                        id=memory.id,
                        memory_type=memory.memory_type,
                        subtype=memory.subtype,
                        title=memory.title,
                        summary=memory.summary,
                        status=memory.status,
                        confidence_level=memory.confidence_level,
                        agent_type=agent_type,
                        created_at=memory.created_at,
                    ),
                )
            )
        else:
            results.append(BulkActionResult(memory_id=mid, success=False, error=error))

    succeeded = sum(1 for r in results if r.success)
    return BulkActionResponse(
        total=len(results),
        succeeded=succeeded,
        failed=len(results) - succeeded,
        results=results,
    )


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
