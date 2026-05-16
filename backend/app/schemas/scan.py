# ABOUTME: Pydantic DTOs for scan creation, reading, SSE event streaming, and artifact count reporting.
# ABOUTME: ScanRead maps directly from the Scan ORM model via from_attributes; SSE DTOs define event shapes.

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel

DepthPreset = Literal["quick", "standard", "deep"]


class ScanCreate(BaseModel):
    repository_url: str
    source_types: list[str]
    depth_preset: DepthPreset = "standard"


class ScanRead(BaseModel):
    id: uuid.UUID
    repository_id: uuid.UUID
    source_types: list[str]
    status: str
    artifact_count: int
    depth_preset: str | None = None
    created_at: datetime
    completed_at: datetime | None = None

    model_config = {"from_attributes": True}


class ArtifactCountsRead(BaseModel):
    source_type: str
    count: int


class ScanEventRead(BaseModel):
    """Shape of each SSE event payload stored in scan_events.payload and yielded to the frontend."""

    event_type: str
    source_type: str | None = None
    artifacts_fetched: int | None = None
    artifacts_expected: int | None = None
    error_message: str | None = None
    total_artifacts: int | None = None
    succeeded_count: int | None = None
    failed_count: int | None = None
    duration_seconds: float | None = None

    model_config = {"from_attributes": False}


class ScanSnapshotRead(BaseModel):
    """Current scan state for the reconnect snapshot endpoint (GET /scans/{id})."""

    id: uuid.UUID
    status: str
    depth_preset: str | None
    source_type_states: dict[str, str]
    artifact_counts: dict[str, int]
    expected_counts: dict[str, int]
    last_event_id: int | None
    created_at: datetime
    completed_at: datetime | None = None

    model_config = {"from_attributes": False}
