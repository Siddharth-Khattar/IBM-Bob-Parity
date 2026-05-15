# ABOUTME: Pytest fixtures. Spins an in-process FastAPI app against a migrated aiosqlite database.
# ABOUTME: Runs the app lifespan so tests exercise the same engine/readiness path as production.

from __future__ import annotations

from collections.abc import AsyncIterator
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient

from app.config import Environment, LogFormat, Settings
from app.main import create_app


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        environment=Environment.LOCAL,
        database_url=f"sqlite+aiosqlite:///{tmp_path / 'test.db'}",
        log_format=LogFormat.CONSOLE,
        docs_enabled=True,
    )


@pytest.fixture
def migrated_database(settings: Settings, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("APP_DATABASE_URL", settings.database_url)
    alembic_cfg = Config("alembic.ini")
    alembic_cfg.attributes["settings"] = settings
    command.upgrade(alembic_cfg, "head")


@pytest.fixture
def app(
    settings: Settings,
    migrated_database: None,
) -> FastAPI:
    return create_app(settings)


@pytest.fixture
async def client(app: FastAPI) -> AsyncIterator[AsyncClient]:
    async with app.router.lifespan_context(app):
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://testserver") as client:
            yield client
