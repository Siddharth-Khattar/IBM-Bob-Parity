# ABOUTME: Shared FastAPI dependencies. The DbSession alias keeps router signatures terse.

from __future__ import annotations

from typing import Annotated

from fastapi import Cookie, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.browser_session import BrowserSession
from app.db.session import get_session
from app.services.session_service import get_or_create_session

DbSession = Annotated[AsyncSession, Depends(get_session, scope="function")]


async def get_browser_session(
    db: DbSession,
    parity_session: str | None = Cookie(default=None, alias="parity_session"),
) -> BrowserSession:
    """Resolve or create a BrowserSession from the parity_session cookie."""
    return await get_or_create_session(db, parity_session)


BrowserSessionDep = Annotated[BrowserSession, Depends(get_browser_session)]
