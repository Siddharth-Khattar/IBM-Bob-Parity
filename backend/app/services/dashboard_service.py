# ABOUTME: Service layer for repository overview dashboard aggregations.
# ABOUTME: Queries Memory, Scan, and SourceArtifact tables to build a composite stats DTO.

from __future__ import annotations

import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import Text as SaText
from sqlalchemy import case, func, select

from app.db.models.extraction_run import ExtractionRun
from app.db.models.memory import Memory
from app.db.models.memory_source_artifact import MemorySourceArtifact
from app.db.models.scan import Scan
from app.db.models.source_artifact import SourceArtifact
from app.logging import get_logger
from app.schemas.dashboard import (
    OverviewStatsRead,
    PaginatedMemoryResponse,
    SourceHealthRead,
    TimelineEntryRead,
)
from app.schemas.memory import MemoryRead

if TYPE_CHECKING:
    from sqlalchemy.ext.asyncio import AsyncSession

_logger = get_logger("app.services.dashboard_service")


async def get_overview_stats(db: AsyncSession, repository_id: uuid.UUID) -> OverviewStatsRead:
    """Aggregate dashboard statistics for a single repository."""

    # Memory counts grouped by type
    type_stmt = (
        select(Memory.memory_type, func.count())
        .where(Memory.repository_id == repository_id)
        .group_by(Memory.memory_type)
    )
    type_rows = (await db.execute(type_stmt)).all()
    memories_by_type: dict[str, int] = {row[0]: row[1] for row in type_rows}

    # Memory counts grouped by status
    status_stmt = (
        select(Memory.status, func.count()).where(Memory.repository_id == repository_id).group_by(Memory.status)
    )
    status_rows = (await db.execute(status_stmt)).all()
    memories_by_status: dict[str, int] = {row[0]: row[1] for row in status_rows}

    # Memory counts grouped by confidence level
    confidence_stmt = (
        select(Memory.confidence_level, func.count())
        .where(Memory.repository_id == repository_id)
        .group_by(Memory.confidence_level)
    )
    confidence_rows = (await db.execute(confidence_stmt)).all()
    memories_by_confidence: dict[str, int] = {row[0]: row[1] for row in confidence_rows}

    total_memories = sum(memories_by_type.values())

    # Scan aggregates: last scan time and total count
    scan_stmt = select(
        func.max(Scan.created_at).label("last_scan_at"),
        func.count().label("total_scans"),
    ).where(Scan.repository_id == repository_id)
    scan_row = (await db.execute(scan_stmt)).one()
    last_scan_at = scan_row.last_scan_at
    total_scans: int = scan_row.total_scans

    # Source health: per source_type artifact counts, latest fetch time, and aggregate status
    source_health_stmt = (
        select(
            SourceArtifact.source_type,
            func.count().label("artifact_count"),
            func.max(SourceArtifact.fetched_at).label("last_fetched_at"),
            # Derive a status: "degraded" if any artifact failed, otherwise "healthy"
            case(
                (func.sum(case((SourceArtifact.fetch_status == "failed", 1), else_=0)) > 0, "degraded"),
                else_="healthy",
            ).label("status"),
        )
        .where(SourceArtifact.repository_id == repository_id)
        .group_by(SourceArtifact.source_type)
    )
    source_rows = (await db.execute(source_health_stmt)).all()

    source_health = [
        SourceHealthRead(
            source_type=row.source_type,
            artifact_count=row.artifact_count,
            last_fetched_at=row.last_fetched_at,
            status=row.status,
        )
        for row in source_rows
    ]

    _logger.debug(
        "overview_stats_computed",
        repository_id=str(repository_id),
        total_memories=total_memories,
        total_scans=total_scans,
    )

    return OverviewStatsRead(
        total_memories=total_memories,
        memories_by_type=memories_by_type,
        memories_by_status=memories_by_status,
        memories_by_confidence=memories_by_confidence,
        last_scan_at=last_scan_at,
        total_scans=total_scans,
        source_health=source_health,
    )


# ─────────────────────────────────────────────────────────────────────────────
# Paginated memory listing with cursor-based pagination and multi-facet filters
# ─────────────────────────────────────────────────────────────────────────────


def _encode_cursor(created_at: datetime, memory_id: uuid.UUID) -> str:
    """Encode a pagination cursor as 'iso_timestamp_hexid'."""
    return f"{created_at.isoformat()}_{memory_id.hex}"


def _decode_cursor(cursor: str) -> tuple[datetime, uuid.UUID]:
    """Decode a pagination cursor into (created_at, id) pair."""
    parts = cursor.rsplit("_", maxsplit=1)
    if len(parts) != 2:
        raise ValueError("Invalid cursor format")
    ts_str, id_hex = parts
    return datetime.fromisoformat(ts_str), uuid.UUID(id_hex)


async def list_repo_memories(
    db: AsyncSession,
    repository_id: uuid.UUID,
    *,
    memory_type: str | None = None,
    status: str | None = None,
    confidence_level: str | None = None,
    source_type: str | None = None,
    scope: str | None = None,
    search: str | None = None,
    scan_id: uuid.UUID | None = None,
    date_from: str | None = None,
    date_to: str | None = None,
    cursor: str | None = None,
    limit: int = 20,
) -> PaginatedMemoryResponse:
    """List memories for a repository with cursor pagination and faceted filtering."""

    # Base query: join ExtractionRun to get agent_type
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
        .where(Memory.repository_id == repository_id)
    )

    # Faceted filters
    if memory_type:
        stmt = stmt.where(Memory.memory_type == memory_type)
    if status:
        stmt = stmt.where(Memory.status == status)
    if confidence_level:
        stmt = stmt.where(Memory.confidence_level == confidence_level)
    if scan_id:
        stmt = stmt.where(Memory.scan_id == scan_id)
    if search:
        like_term = f"%{search}%"
        stmt = stmt.where((Memory.title.ilike(like_term)) | (Memory.summary.ilike(like_term)))
    if date_from:
        stmt = stmt.where(Memory.created_at >= datetime.fromisoformat(date_from))
    if date_to:
        stmt = stmt.where(Memory.created_at <= datetime.fromisoformat(date_to))

    if source_type:
        stmt = (
            stmt.join(MemorySourceArtifact, MemorySourceArtifact.memory_id == Memory.id)
            .join(SourceArtifact, SourceArtifact.id == MemorySourceArtifact.source_artifact_id)
            .where(SourceArtifact.source_type == source_type)
            .distinct()
        )

    # scope: search within payload JSONB for scope patterns
    if scope:
        stmt = stmt.where(func.cast(Memory.payload, SaText()).ilike(f"%{scope}%"))

    # Cursor-based pagination: seek past the cursor position
    if cursor:
        cursor_ts, cursor_id = _decode_cursor(cursor)
        stmt = stmt.where(
            (Memory.created_at < cursor_ts) | ((Memory.created_at == cursor_ts) & (Memory.id < cursor_id))
        )

    # Order and limit (fetch one extra to determine if next page exists)
    stmt = stmt.order_by(Memory.created_at.desc(), Memory.id.desc()).limit(limit + 1)

    result = await db.execute(stmt)
    rows = result.all()

    has_next = len(rows) > limit
    items_rows = rows[:limit]

    items = [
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
        for row in items_rows
    ]

    next_cursor: str | None = None
    if has_next and items_rows:
        last = items_rows[-1]
        next_cursor = _encode_cursor(last.created_at, last.id)

    _logger.debug(
        "list_repo_memories",
        repository_id=str(repository_id),
        result_count=len(items),
        has_next=has_next,
    )

    return PaginatedMemoryResponse(items=items, next_cursor=next_cursor)


# ─────────────────────────────────────────────────────────────────────────────
# Decision timeline: chronologically ordered decisions and rejected approaches
# ─────────────────────────────────────────────────────────────────────────────

_TIMELINE_MEMORY_TYPES = ("decision", "rejected_approach")
_TIMELINE_LIMIT = 100


async def get_timeline_entries(
    db: AsyncSession,
    repository_id: uuid.UUID,
) -> list[TimelineEntryRead]:
    """Fetch decision and rejected-approach memories for the timeline view.

    For each memory, extracts evidence_spans from the JSONB payload and resolves
    source_artifact_ids to their external URLs.
    """

    stmt = (
        select(
            Memory.id,
            Memory.memory_type,
            Memory.title,
            Memory.summary,
            Memory.confidence_level,
            Memory.confidence_reasoning,
            Memory.payload,
            Memory.created_at,
        )
        .where(Memory.repository_id == repository_id)
        .where(Memory.memory_type.in_(_TIMELINE_MEMORY_TYPES))
        .order_by(Memory.created_at.desc())
        .limit(_TIMELINE_LIMIT)
    )

    result = await db.execute(stmt)
    rows = result.all()

    if not rows:
        return []

    # Collect all source_artifact_ids across rows for a single batch lookup
    all_artifact_ids: set[uuid.UUID] = set()
    for row in rows:
        payload = row.payload or {}
        for raw_id in payload.get("source_artifact_ids", []):
            try:
                all_artifact_ids.add(uuid.UUID(raw_id) if isinstance(raw_id, str) else raw_id)
            except (ValueError, TypeError):
                continue

    # Batch-resolve artifact IDs to URLs
    artifact_url_map: dict[uuid.UUID, str] = {}
    if all_artifact_ids:
        url_stmt = select(SourceArtifact.id, SourceArtifact.url).where(SourceArtifact.id.in_(list(all_artifact_ids)))
        url_rows = (await db.execute(url_stmt)).all()
        artifact_url_map = {r.id: r.url for r in url_rows}

    # Build response entries
    entries: list[TimelineEntryRead] = []
    for row in rows:
        payload = row.payload or {}
        evidence_spans = payload.get("evidence_spans", [])
        source_artifact_ids = payload.get("source_artifact_ids", [])

        source_urls: list[str] = []
        for raw_id in source_artifact_ids:
            try:
                parsed_id = uuid.UUID(raw_id) if isinstance(raw_id, str) else raw_id
            except (ValueError, TypeError):
                continue
            url = artifact_url_map.get(parsed_id)
            if url:
                source_urls.append(url)

        entries.append(
            TimelineEntryRead(
                id=row.id,
                memory_type=row.memory_type,
                title=row.title,
                summary=row.summary,
                confidence_level=row.confidence_level,
                confidence_reasoning=row.confidence_reasoning,
                evidence_spans=evidence_spans,
                source_urls=source_urls,
                created_at=row.created_at,
            )
        )

    _logger.debug(
        "timeline_entries_fetched",
        repository_id=str(repository_id),
        count=len(entries),
    )

    return entries
