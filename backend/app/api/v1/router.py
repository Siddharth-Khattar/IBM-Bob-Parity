# ABOUTME: Aggregates every v1 sub-router behind a single APIRouter mounted at /api/v1.
# ABOUTME: New feature routers are mounted here as the API surface grows.

from __future__ import annotations

from fastapi import APIRouter

from app.api.v1 import auth, memories, repos, scans

api_router = APIRouter(prefix="/v1")
api_router.include_router(auth.router)
api_router.include_router(memories.router)
api_router.include_router(repos.router)
api_router.include_router(scans.router)
