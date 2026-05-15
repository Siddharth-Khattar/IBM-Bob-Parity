# ABOUTME: Async engine + session factory. Engine lifecycle is owned by the FastAPI lifespan.
# ABOUTME: `get_session` is the FastAPI dependency used by routers that need database access.

from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.pool import StaticPool

from app.config import Settings

_engine: AsyncEngine | None = None
_session_factory: async_sessionmaker[AsyncSession] | None = None


@asynccontextmanager
async def lifespan_engine(settings: Settings) -> AsyncIterator[AsyncEngine]:
    """Create the process-wide async engine and tear it down on shutdown."""

    global _engine, _session_factory

    engine = create_async_engine(settings.database_url, **_engine_options(settings))
    _engine = engine
    _session_factory = async_sessionmaker(bind=engine, expire_on_commit=False, autoflush=False)
    try:
        yield engine
    finally:
        await engine.dispose()
        _engine = None
        _session_factory = None


async def get_session() -> AsyncIterator[AsyncSession]:
    """FastAPI dependency yielding a scoped async session.

    Owns the unit-of-work boundary: commits on success, rolls back on any
    exception bubbling out of the request handler. Services must not call
    `session.commit()` themselves so this contract stays the single source
    of truth for transaction lifecycle.
    """

    if _session_factory is None:
        raise RuntimeError("Database session factory not initialised; ensure the app lifespan is active.")

    async with _session_factory() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise


def get_engine() -> AsyncEngine:
    if _engine is None:
        raise RuntimeError("Database engine not initialised; lifespan has not run.")
    return _engine


def _engine_options(settings: Settings) -> dict[str, object]:
    database_url = settings.database_url
    if database_url.startswith("sqlite+aiosqlite"):
        options: dict[str, object] = {"echo": False}
        if database_url.endswith(":memory:"):
            # StaticPool keeps the single in-memory connection alive across sessions
            # so schema created in one session is visible to the next.
            options["poolclass"] = StaticPool
        return options

    return {
        "echo": False,
        "pool_pre_ping": True,
        "pool_size": settings.db_pool_size,
        "max_overflow": settings.db_max_overflow,
        "pool_recycle": settings.db_pool_recycle_seconds,
    }
