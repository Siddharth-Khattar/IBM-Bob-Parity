# ABOUTME: Pydantic DTO for browser session state exposed to the frontend.
# ABOUTME: Never exposes raw tokens; only boolean flags indicating connection status.

from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel


class SessionRead(BaseModel):
    id: uuid.UUID
    created_at: datetime
    has_github_token: bool
    has_gitlab_token: bool

    model_config = {"from_attributes": True}
