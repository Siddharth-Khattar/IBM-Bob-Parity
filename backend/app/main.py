# ABOUTME: FastAPI application factory. Owns lifespan, middleware order, and router mounting.
# ABOUTME: Uvicorn is started with --factory so create_app is invoked once per worker.

from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from starlette.middleware.sessions import SessionMiddleware

from app.api.v1 import api_router
from app.config import Settings, get_settings
from app.db.session import get_engine, lifespan_engine
from app.logging import configure_logging, get_logger
from app.middleware import RequestContextMiddleware
from app.schemas.health import HealthStatus


def create_app(settings: Settings | None = None) -> FastAPI:
    resolved = settings or get_settings()
    configure_logging(resolved)
    logger = get_logger("app.app")

    @asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
        logger.info(
            "app_starting",
            environment=resolved.environment.value,
            log_format=resolved.log_format.value,
        )
        async with lifespan_engine(resolved):
            yield
        logger.info("app_stopped")

    app = FastAPI(
        title="Parity API",
        version="0.1.0",
        docs_url="/api/docs" if resolved.docs_enabled else None,
        redoc_url=None,
        openapi_url="/api/openapi.json" if resolved.docs_enabled else None,
        lifespan=lifespan,
    )

    # SessionMiddleware MUST be registered before other middleware.
    # Starlette applies middleware in LIFO order; registering first means it runs outermost.
    # Authlib's request.session requires SessionMiddleware to be active before OAuth callbacks.
    app.add_middleware(
        SessionMiddleware,
        secret_key=resolved.session_secret_key,
        https_only=resolved.environment != "local",
    )
    app.add_middleware(RequestContextMiddleware)
    if resolved.cors_origins:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=resolved.cors_origins,
            allow_credentials=True,
            allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"],
            allow_headers=["authorization", "content-type", "x-request-id"],
            expose_headers=["x-request-id"],
        )

    app.include_router(api_router, prefix="/api")

    # Uvicorn binds to the `PORT` env var directly at runtime (Cloud Run contract);
    # `Settings.port` is the typed view of that same value, used by `make run`.
    @app.get(
        "/healthz",
        tags=["health"],
        response_model=HealthStatus,
        operation_id="livenessProbe",
    )
    async def healthz() -> HealthStatus:
        return HealthStatus(status="ok")

    @app.get(
        "/readyz",
        tags=["health"],
        response_model=HealthStatus,
        operation_id="readinessProbe",
    )
    async def readyz() -> HealthStatus:
        # Cheapest round-trip that proves the pool can reach Postgres.
        async with get_engine().connect() as conn:
            await conn.execute(text("SELECT 1"))
        return HealthStatus(status="ready")

    return app
