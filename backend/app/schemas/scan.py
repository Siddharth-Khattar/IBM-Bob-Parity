# ABOUTME: Pydantic DTOs for scan creation, reading, and artifact count reporting.
# ABOUTME: ScanRead maps directly from the Scan ORM model via from_attributes.

from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel


class ScanCreate(BaseModel):
    repository_url: str
    source_types: list[str]


class ScanRead(BaseModel):
    id: uuid.UUID
    repository_id: uuid.UUID
    source_types: list[str]
    status: str
    artifact_count: int
    created_at: datetime

    model_config = {"from_attributes": True}


class ArtifactCountsRead(BaseModel):
    source_type: str
    count: int
