# ABOUTME: Aggregates every v1 sub-router behind a single APIRouter mounted at /api/v1.
# ABOUTME: New feature routers are mounted here; auth.router will be added in Plan 02.

from __future__ import annotations

from fastapi import APIRouter

from app.api.v1 import repos, scans

api_router = APIRouter(prefix="/v1")
api_router.include_router(repos.router)
api_router.include_router(scans.router)
# auth.router included in Plan 02
