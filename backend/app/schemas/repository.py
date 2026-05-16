# ABOUTME: Pydantic DTOs for repository probe and CRUD operations.
# ABOUTME: ProbeResult communicates accessibility without exposing internal DB state.

from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel


class ProbeResult(BaseModel):
    url: str
    provider: str
    owner: str
    name: str
    is_public: bool
    is_private: bool = False
    possibly_private: bool = False


class RepositoryCreate(BaseModel):
    url: str
    provider: str
    owner: str
    name: str


class RepositoryRead(BaseModel):
    id: uuid.UUID
    session_id: uuid.UUID
    provider: str
    owner: str
    name: str
    url: str
    is_private: bool
    created_at: datetime

    model_config = {"from_attributes": True}
