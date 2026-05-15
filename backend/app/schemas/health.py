# ABOUTME: DTO for liveness/readiness probe responses.
# ABOUTME: Lives in `schemas` so app.main can use it without importing v1 router modules.

from __future__ import annotations

from pydantic import BaseModel


class HealthStatus(BaseModel):
    status: str
