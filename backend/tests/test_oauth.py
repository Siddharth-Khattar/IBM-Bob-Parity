# ABOUTME: Tests for OAuth endpoints and session service token/rotation functions.
# ABOUTME: Covers store_github_token, rotate_session, and auth router endpoint behavior.

from __future__ import annotations

import uuid

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import async_sessionmaker

from app.db.models.browser_session import BrowserSession
from app.db.session import get_engine
from app.services.session_service import rotate_session, store_github_token


@pytest.mark.anyio
async def test_store_github_token_sets_token(client: AsyncClient) -> None:
    """store_github_token should persist the given token on the session row."""

    session_factory = async_sessionmaker(get_engine(), expire_on_commit=False)
    async with session_factory() as db:
        browser_session = BrowserSession()
        db.add(browser_session)
        await db.flush()

        assert browser_session.github_access_token is None

        await store_github_token(db, browser_session, "gho_test_token_123")

        assert browser_session.github_access_token == "gho_test_token_123"
        await db.commit()


@pytest.mark.anyio
async def test_rotate_session_creates_new_session_with_tokens(client: AsyncClient) -> None:
    """rotate_session should create a new BrowserSession with copied tokens and a different UUID."""

    session_factory = async_sessionmaker(get_engine(), expire_on_commit=False)
    async with session_factory() as db:
        old_session = BrowserSession()
        old_session.github_access_token = "gho_existing_token"
        old_session.gitlab_access_token = "glpat-existing_token"
        db.add(old_session)
        await db.flush()

        old_id = old_session.id

        new_session = await rotate_session(db, old_session)

        assert new_session.id != old_id
        assert isinstance(new_session.id, uuid.UUID)
        assert new_session.github_access_token == "gho_existing_token"
        assert new_session.gitlab_access_token == "glpat-existing_token"
        await db.commit()


@pytest.mark.anyio
async def test_auth_github_start_redirects(client: AsyncClient) -> None:
    """GET /api/v1/auth/github/start should redirect to GitHub OAuth authorization page."""
    response = await client.get(
        "/api/v1/auth/github/start",
        params={"repo_url": "https://github.com/owner/repo"},
        follow_redirects=False,
    )
    # Should be a redirect (302) to GitHub
    assert response.status_code == 302
    location = response.headers.get("location", "")
    assert "github.com/login/oauth/authorize" in location


@pytest.mark.anyio
async def test_auth_router_is_mounted(client: AsyncClient) -> None:
    """The auth router should be accessible under /api/v1/auth/."""
    # Just check we get a redirect or known response, not 404
    response = await client.get("/api/v1/auth/github/start", follow_redirects=False)
    # 302 redirect or 400 (missing config) - anything but 404 means the router is mounted
    assert response.status_code != 404
