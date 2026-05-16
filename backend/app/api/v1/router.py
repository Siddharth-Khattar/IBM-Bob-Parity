# ABOUTME: Aggregates every v1 sub-router behind a single APIRouter mounted at /api/v1.

from __future__ import annotations

from fastapi import APIRouter

api_router = APIRouter(prefix="/v1")
