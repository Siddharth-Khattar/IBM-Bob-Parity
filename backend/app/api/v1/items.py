# ABOUTME: Items demo router. Thin endpoints; persistence lives in app.services.items.

from __future__ import annotations

from fastapi import APIRouter, status

from app.api.deps import DbSession
from app.schemas.items import ItemCreate, ItemRead
from app.services import items as items_service

router = APIRouter(prefix="/items", tags=["items"])


@router.get("", response_model=list[ItemRead])
async def list_items(session: DbSession) -> list[ItemRead]:
    rows = await items_service.list_items(session)
    return [ItemRead.model_validate(row) for row in rows]


@router.post("", response_model=ItemRead, status_code=status.HTTP_201_CREATED)
async def create_item(payload: ItemCreate, session: DbSession) -> ItemRead:
    row = await items_service.create_item(session, payload)
    return ItemRead.model_validate(row)
