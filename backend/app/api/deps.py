# ABOUTME: Shared FastAPI dependencies. The DbSession alias keeps router signatures terse.

from __future__ import annotations

from typing import Annotated

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_session

DbSession = Annotated[AsyncSession, Depends(get_session, scope="function")]
