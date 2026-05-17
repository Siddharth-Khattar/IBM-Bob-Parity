# ABOUTME: Pydantic DTOs for the repository overview dashboard endpoint.
# ABOUTME: Exposes aggregated stats (memory counts by type/status/confidence, scan history, source health).

from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel

from app.schemas.memory import MemoryRead


class SourceHealthRead(BaseModel):
    source_type: str
    artifact_count: int
    last_fetched_at: datetime | None
    status: str

    model_config = {"from_attributes": True}


class OverviewStatsRead(BaseModel):
    total_memories: int
    memories_by_type: dict[str, int]
    memories_by_status: dict[str, int]
    memories_by_confidence: dict[str, int]
    last_scan_at: datetime | None
    total_scans: int
    source_health: list[SourceHealthRead]

    model_config = {"from_attributes": True}


class PaginatedMemoryResponse(BaseModel):
    """Paginated list of memories with opaque cursor for next page retrieval."""

    items: list[MemoryRead]
    next_cursor: str | None


class TimelineEntryRead(BaseModel):
    """Single decision or rejected-approach entry for the timeline view."""

    id: uuid.UUID
    memory_type: str
    title: str
    summary: str
    confidence_level: str
    confidence_reasoning: str
    evidence_spans: list[dict[str, str | int]]
    source_urls: list[str]
    created_at: datetime

    model_config = {"from_attributes": True}
