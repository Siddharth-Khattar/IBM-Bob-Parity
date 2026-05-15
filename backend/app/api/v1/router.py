# ABOUTME: Aggregates every v1 sub-router behind a single APIRouter mounted at /api/v1.

from __future__ import annotations

from fastapi import APIRouter

from app.api.v1 import items

api_router = APIRouter(prefix="/v1")
api_router.include_router(items.router)
