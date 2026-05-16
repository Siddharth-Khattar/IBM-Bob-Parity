# ABOUTME: GitHub (and future GitLab) OAuth authorization code flow endpoints.
# ABOUTME: Uses Authlib Starlette client for redirect + token exchange; stores tokens in BrowserSession rows.

from __future__ import annotations

import urllib.parse

from authlib.integrations.starlette_client import OAuth
from fastapi import APIRouter, Request
from fastapi.responses import RedirectResponse

from app.api.deps import BrowserSessionDep, DbSession
from app.config import get_settings
from app.logging import get_logger
from app.services import session_service

_logger = get_logger("app.api.v1.auth")

router = APIRouter(prefix="/auth", tags=["auth"])

# OAuth client registry - registered at module level per Authlib conventions.
# Uses get_settings() so credentials are loaded once from environment.
_settings = get_settings()
oauth = OAuth()
oauth.register(
    name="github",
    client_id=_settings.github_client_id,
    client_secret=_settings.github_client_secret,
    authorize_url="https://github.com/login/oauth/authorize",
    access_token_url="https://github.com/login/oauth/access_token",
    client_kwargs={"scope": "repo"},
)
oauth.register(
    name="gitlab",
    client_id=_settings.gitlab_client_id,
    client_secret=_settings.gitlab_client_secret,
    authorize_url="https://gitlab.com/oauth/authorize",
    access_token_url="https://gitlab.com/oauth/token",
    client_kwargs={"scope": "read_api"},
)

# Cookie config shared between start and callback
_COOKIE_MAX_AGE = 60 * 60 * 24 * 30  # 30 days
_COOKIE_SECURE = _settings.environment != "local"


@router.get("/{provider}/start", operation_id="startOAuth")
async def start_oauth(
    provider: str,
    request: Request,
    repo_url: str = "",
) -> RedirectResponse:
    """Initiate OAuth authorization code flow for the given provider.

    Stores the repo URL and redirect target in the Starlette session cookie
    (short-lived CSRF state) so the callback can recover them. The parity_session
    cookie (PostgreSQL-backed) is a separate mechanism for durable session state.
    """
    # Store OAuth context in Starlette session (cookie-based, for CSRF state only)
    request.session["oauth_repo_url"] = repo_url
    request.session["oauth_redirect_after"] = "/"

    client = oauth.create_client(provider)
    if client is None:
        _logger.warning("unsupported_oauth_provider", provider=provider)
        return RedirectResponse(url="/", status_code=302)

    redirect_uri = str(request.url_for("oauth_callback", provider=provider))
    return await client.authorize_redirect(request, redirect_uri)


@router.get("/{provider}/callback", name="oauth_callback", operation_id="oauthCallback")
async def oauth_callback(
    provider: str,
    request: Request,
    db: DbSession,
    browser_session: BrowserSessionDep,
) -> RedirectResponse:
    """Handle OAuth callback after user approves on the provider site.

    Exchanges the authorization code for an access token via Authlib, stores
    the token in the BrowserSession row, rotates the session to prevent fixation,
    and redirects back to the app with the repo URL pre-filled.
    """
    client = oauth.create_client(provider)
    if client is None:
        _logger.warning("unsupported_oauth_provider_callback", provider=provider)
        return RedirectResponse(url="/", status_code=302)

    token = await client.authorize_access_token(request)
    access_token: str = token["access_token"]

    # Persist token on the current session row (provider-specific storage)
    if provider == "github":
        await session_service.store_github_token(db, browser_session, access_token)
    elif provider == "gitlab":
        await session_service.store_gitlab_token(db, browser_session, access_token)

    # Rotate session to prevent session fixation (T-02-02)
    new_session = await session_service.rotate_session(db, browser_session)

    # Recover OAuth context from Starlette session (CSRF cookie, not parity_session)
    repo_url: str = request.session.pop("oauth_repo_url", "")
    redirect_after: str = request.session.pop("oauth_redirect_after", "/")

    # Build redirect URL with repo_url pre-filled (D-06)
    if repo_url:
        separator = "&" if "?" in redirect_after else "?"
        redirect_url = f"{redirect_after}{separator}repo_url={urllib.parse.quote(repo_url, safe='')}"
    else:
        redirect_url = redirect_after

    response = RedirectResponse(url=redirect_url, status_code=302)
    response.set_cookie(
        key="parity_session",
        value=str(new_session.id),
        httponly=True,
        samesite="lax",
        secure=_COOKIE_SECURE,
        max_age=_COOKIE_MAX_AGE,
        path="/",
    )

    _logger.info(
        "oauth_callback_complete",
        provider=provider,
        new_session_id=str(new_session.id),
    )
    return response
