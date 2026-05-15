# ABOUTME: Round-trip tests for the items demo: list starts empty, POST persists, list returns the new row.

from __future__ import annotations

from httpx import AsyncClient


async def test_list_items_empty(client: AsyncClient) -> None:
    response = await client.get("/api/v1/items")
    assert response.status_code == 200
    assert response.json() == []


async def test_create_then_list_item(client: AsyncClient) -> None:
    create_response = await client.post(
        "/api/v1/items",
        json={"name": "hello"},
    )
    assert create_response.status_code == 201
    created = create_response.json()
    assert created["name"] == "hello"
    assert isinstance(created["id"], int)
    assert "created_at" in created

    list_response = await client.get("/api/v1/items")
    assert list_response.status_code == 200
    items = list_response.json()
    assert len(items) == 1
    assert items[0]["id"] == created["id"]
    assert items[0]["name"] == "hello"


async def test_create_item_rejects_blank_name(client: AsyncClient) -> None:
    response = await client.post("/api/v1/items", json={"name": ""})
    assert response.status_code == 422


async def test_create_item_rejects_whitespace_name(client: AsyncClient) -> None:
    response = await client.post("/api/v1/items", json={"name": "   "})
    assert response.status_code == 422


async def test_create_item_trims_name(client: AsyncClient) -> None:
    response = await client.post("/api/v1/items", json={"name": "  hello  "})
    assert response.status_code == 201
    assert response.json()["name"] == "hello"
