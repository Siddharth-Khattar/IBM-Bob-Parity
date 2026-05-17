# ABOUTME: Pydantic response DTOs for the Memory API surface (list and detail views).
# ABOUTME: MemoryRead powers the list endpoint; MemoryDetailRead includes evidence spans and provenance.

from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel


class EvidenceSpanRead(BaseModel):
    """A single evidence span linking a memory to its source artifact."""

    artifact_id: str
    field_path: str
    start_offset: int
    end_offset: int
    snippet: str


class MemoryRead(BaseModel):
    """Summary DTO for the memory list endpoint."""

    id: uuid.UUID
    memory_type: str
    subtype: str | None
    title: str
    summary: str
    status: str
    confidence_level: str
    agent_type: str
    created_at: datetime

    model_config = {"from_attributes": True}


class MemoryDetailRead(BaseModel):
    """Full DTO for the memory detail endpoint with evidence spans and provenance."""

    id: uuid.UUID
    memory_type: str
    subtype: str | None
    title: str
    summary: str
    status: str
    confidence_level: str
    agent_type: str
    confidence_reasoning: str
    rationale: str
    evidence_spans: list[EvidenceSpanRead]
    source_artifact_ids: list[str]
    extraction_run_id: uuid.UUID
    scan_id: uuid.UUID
    repository_id: uuid.UUID
    created_at: datetime

    model_config = {"from_attributes": True}
