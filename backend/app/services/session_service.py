# ABOUTME: Session lifecycle service for anonymous browser sessions.
# ABOUTME: Creates or retrieves BrowserSession rows; never calls session.commit().

from __future__ import annotations

import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.browser_session import BrowserSession
from app.logging import get_logger

_logger = get_logger("app.services.session_service")


async def get_or_create_session(db: AsyncSession, session_id: str | None) -> BrowserSession:
    """Return existing session row or create a fresh one.

    If the cookie ID is present but the row is missing (e.g., after a DB wipe),
    silently bootstrap a new session rather than raising a 401.
    """
    if session_id:
        try:
            parsed_id = uuid.UUID(session_id)
        except ValueError:
            _logger.warning("invalid_session_id_format", session_id=session_id)
            parsed_id = None

        if parsed_id:
            result = await db.execute(select(BrowserSession).where(BrowserSession.id == parsed_id))
            existing = result.scalar_one_or_none()
            if existing:
                return existing

    session = BrowserSession()
    db.add(session)
    await db.flush()
    _logger.info("session_created", session_id=str(session.id))
    return session
