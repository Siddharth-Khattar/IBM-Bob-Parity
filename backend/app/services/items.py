# ABOUTME: Items domain service. Routers stay thin and delegate persistence concerns here.

from __future__ import annotations

from collections.abc import Sequence

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Item
from app.schemas.items import ItemCreate


async def list_items(session: AsyncSession) -> Sequence[Item]:
    result = await session.execute(select(Item).order_by(Item.created_at.desc(), Item.id.desc()))
    return result.scalars().all()


async def create_item(session: AsyncSession, payload: ItemCreate) -> Item:
    item = Item(name=payload.name)
    session.add(item)
    # Flush + refresh so the server-default `created_at` is populated before we
    # return the row. The transaction itself is committed by the get_session
    # dependency once the request handler returns successfully.
    await session.flush()
    await session.refresh(item)
    return item
