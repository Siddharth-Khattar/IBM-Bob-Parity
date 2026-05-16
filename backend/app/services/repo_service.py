# ABOUTME: Repository domain service handling URL parsing, VCS adapter resolution, and repo persistence.
# ABOUTME: Orchestrates the probe flow and upserts repository rows without calling session.commit().

from __future__ import annotations

import re
import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.browser_session import BrowserSession
from app.db.models.repository import Repository
from app.logging import get_logger
from app.schemas.repository import ProbeResult
from app.vcs.adapter import VCSAdapter
from app.vcs.github import GitHubAdapter
from app.vcs.gitlab import GitLabAdapter

_logger = get_logger("app.services.repo_service")

_REPO_URL_PATTERN = re.compile(r"^https?://(github\.com|gitlab\.com)/([^/]+)/([^/]+?)(?:\.git)?/?$")


def parse_repo_url(url: str) -> tuple[str, str, str]:
    """Extract (provider, owner, name) from a GitHub or GitLab repository URL.

    Raises ValueError if the URL does not match expected patterns.
    """
    match = _REPO_URL_PATTERN.match(url)
    if not match:
        raise ValueError(f"Unsupported repository URL format: {url}")

    domain, owner, name = match.group(1), match.group(2), match.group(3)
    provider = "github" if "github.com" in domain else "gitlab"
    return provider, owner, name


def get_vcs_adapter(provider: str, token: str | None = None) -> VCSAdapter:
    """Factory returning the appropriate VCS adapter for the given provider."""
    if provider == "github":
        return GitHubAdapter()
    if provider == "gitlab":
        return GitLabAdapter()
    raise NotImplementedError(f"VCS adapter for '{provider}' is not yet implemented.")


async def list_session_repositories(db: AsyncSession, session_id: uuid.UUID) -> list[Repository]:
    """Return up to 10 most recent repositories tied to a browser session.

    Powers the scan history list so returning users can see previously scanned repos (D-04).
    """
    result = await db.execute(
        select(Repository).where(Repository.session_id == session_id).order_by(Repository.created_at.desc()).limit(10)
    )
    return list(result.scalars().all())


async def probe_repo(
    db: AsyncSession,
    session: BrowserSession,
    url: str,
) -> ProbeResult:
    """Parse repository URL, probe the VCS provider, and return accessibility info."""
    provider, owner, name = parse_repo_url(url)
    adapter = get_vcs_adapter(provider, session.github_access_token)

    access_token = session.github_access_token if provider == "github" else session.gitlab_access_token
    result = await adapter.probe_repository(owner, name, access_token)

    exists = result.get("exists", False)
    is_private_flag = result.get("private", False)
    is_public = exists and not is_private_flag
    # is_private=True signals the repo exists and is accessible with the stored token
    is_private = exists and is_private_flag
    possibly_private = result.get("possibly_private", False)

    return ProbeResult(
        url=url,
        provider=provider,
        owner=owner,
        name=name,
        is_public=is_public,
        is_private=is_private,
        possibly_private=possibly_private,
    )


async def get_or_create_repository(
    db: AsyncSession,
    session_id: uuid.UUID,
    provider: str,
    owner: str,
    name: str,
    url: str,
    is_private: bool = False,
) -> Repository:
    """Find existing repository by natural key or create a new one."""
    result = await db.execute(
        select(Repository).where(
            Repository.session_id == session_id,
            Repository.provider == provider,
            Repository.owner == owner,
            Repository.name == name,
        )
    )
    existing = result.scalar_one_or_none()
    if existing:
        return existing

    repo = Repository(
        session_id=session_id,
        provider=provider,
        owner=owner,
        name=name,
        url=url,
        is_private=is_private,
    )
    db.add(repo)
    await db.flush()
    _logger.info("repository_created", repo_id=str(repo.id), provider=provider, owner=owner, name=name)
    return repo
