# ABOUTME: Smoke tests that prove the app factory + routers + middleware boot cleanly.

from __future__ import annotations

import pytest
from httpx import ASGITransport, AsyncClient

from app.config import Environment, Settings
from app.main import create_app


async def test_liveness(client: AsyncClient) -> None:
    response = await client.get("/healthz")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


async def test_readiness_checks_database(client: AsyncClient) -> None:
    response = await client.get("/readyz")
    assert response.status_code == 200
    assert response.json() == {"status": "ready"}


async def test_request_id_is_echoed(client: AsyncClient) -> None:
    response = await client.get("/healthz", headers={"x-request-id": "fixed-id-123"})
    assert response.headers.get("x-request-id") == "fixed-id-123"


async def test_invalid_request_id_is_replaced(client: AsyncClient) -> None:
    response = await client.get("/healthz", headers={"x-request-id": "not valid"})
    returned_id = response.headers.get("x-request-id")
    assert returned_id is not None
    assert returned_id != "not valid"


async def test_cors_preflight_allows_configured_origin(settings: Settings) -> None:
    origin = "https://frontend.example"
    app = create_app(settings.model_copy(update={"cors_origins": [origin]}))
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as cors_client:
        response = await cors_client.options(
            "/healthz",
            headers={
                "Origin": origin,
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "content-type,x-request-id",
            },
        )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == origin
    assert response.headers["access-control-allow-credentials"] == "true"


def test_production_rejects_wildcard_cors() -> None:
    with pytest.raises(ValueError, match="cors_origins"):
        Settings(
            environment=Environment.PRODUCTION,
            cors_origins=["*"],
            docs_enabled=False,
            session_secret_key="production-safe-key-1234567890abcdef",
        )


def test_production_rejects_enabled_docs() -> None:
    with pytest.raises(ValueError, match="docs_enabled"):
        Settings(
            environment=Environment.PRODUCTION,
            docs_enabled=True,
            session_secret_key="production-safe-key-1234567890abcdef",
        )


async def test_openapi_schema_is_available(client: AsyncClient) -> None:
    response = await client.get("/api/openapi.json")
    assert response.status_code == 200
    schema = response.json()
    assert schema["info"]["title"] == "Parity API"
    assert "/healthz" in schema["paths"]
    assert "/readyz" in schema["paths"]
