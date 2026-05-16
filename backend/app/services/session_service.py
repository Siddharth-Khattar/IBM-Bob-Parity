# ABOUTME: Session lifecycle service for anonymous browser sessions.
# ABOUTME: Creates or retrieves BrowserSession rows; never calls session.commit().

from __future__ import annotations

import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.browser_session import BrowserSession
from app.logging import get_logger

_logger = get_logger("app.services.session_service")


async def store_github_token(db: AsyncSession, session: BrowserSession, token: str) -> None:
    """Persist a GitHub OAuth access token on an existing session row.

    The session is already tracked by SQLAlchemy, so db.add() ensures
    dirty-state detection picks up the attribute change. The caller (or
    the request-level get_session dependency) owns the commit.
    """
    session.github_access_token = token
    db.add(session)
    _logger.info("github_token_stored", session_id=str(session.id))


async def store_gitlab_token(db: AsyncSession, session: BrowserSession, token: str) -> None:
    """Persist a GitLab OAuth access token on an existing session row.

    Mirrors store_github_token exactly; the caller owns the commit.
    """
    session.gitlab_access_token = token
    db.add(session)
    _logger.info("gitlab_token_stored", session_id=str(session.id))


async def rotate_session(db: AsyncSession, old_session: BrowserSession) -> BrowserSession:
    """Create a new BrowserSession copying OAuth tokens from the old one.

    Session rotation after OAuth prevents session fixation attacks (T-02-02).
    The old session row is left intact (no deletion) so in-flight requests
    referencing the old cookie still resolve to a valid row until they expire.
    """
    new_session = BrowserSession(
        github_access_token=old_session.github_access_token,
        gitlab_access_token=old_session.gitlab_access_token,
    )
    db.add(new_session)
    await db.flush()
    _logger.info(
        "session_rotated",
        old_session_id=str(old_session.id),
        new_session_id=str(new_session.id),
    )
    return new_session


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
