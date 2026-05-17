# ABOUTME: Pydantic response DTOs for the Memory API surface (list and detail views).
# ABOUTME: MemoryRead powers the list endpoint; MemoryDetailRead includes evidence spans and provenance.

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, Field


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


# ─────────────────────────────────────────────────────────────────────────────
# Curation Action DTOs (discriminated union via "action" field)
# ─────────────────────────────────────────────────────────────────────────────


class DismissAction(BaseModel):
    """Mark a memory as dismissed (removed from active view)."""

    action: Literal["dismiss"] = "dismiss"


class FlagAction(BaseModel):
    """Flag a memory for review."""

    action: Literal["flag"] = "flag"


class ConfirmAction(BaseModel):
    """Confirm a memory as verified and trustworthy."""

    action: Literal["confirm"] = "confirm"


class EditAction(BaseModel):
    """Edit the title and/or summary of a memory."""

    action: Literal["edit"] = "edit"
    title: str | None = None
    summary: str | None = None


class SupersedeAction(BaseModel):
    """Mark this memory as superseded by another (newer) memory."""

    action: Literal["supersede"] = "supersede"
    superseded_by_id: uuid.UUID


class MergeAction(BaseModel):
    """Merge this memory into a target memory (this one becomes dismissed)."""

    action: Literal["merge"] = "merge"
    target_id: uuid.UUID


class UnmergeAction(BaseModel):
    """Reverse a previous merge, restoring the memory to CANDIDATE."""

    action: Literal["unmerge"] = "unmerge"


MemoryAction = Annotated[
    DismissAction | FlagAction | ConfirmAction | EditAction | SupersedeAction | MergeAction | UnmergeAction,
    Field(discriminator="action"),
]


# ─────────────────────────────────────────────────────────────────────────────
# Bulk Action DTOs
# ─────────────────────────────────────────────────────────────────────────────


class BulkActionRequest(BaseModel):
    """Request body for applying a curation action to multiple memories at once."""

    memory_ids: list[uuid.UUID] = Field(min_length=1, max_length=100)
    action: MemoryAction


class BulkActionResult(BaseModel):
    """Per-item result within a bulk action response."""

    memory_id: uuid.UUID
    success: bool
    error: str | None = None
    memory: MemoryRead | None = None


class BulkActionResponse(BaseModel):
    """Response for bulk actions with partial-success semantics."""

    total: int
    succeeded: int
    failed: int
    results: list[BulkActionResult]
