# ABOUTME: Repository domain service handling URL parsing, VCS adapter resolution, and repo persistence.
# ABOUTME: Orchestrates the probe flow and upserts repository rows without calling session.commit().

from __future__ import annotations

import uuid
from dataclasses import dataclass
from urllib.parse import quote, unquote, urlsplit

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

_SUPPORTED_REPO_HOSTS = {
    "github.com": "github",
    "gitlab.com": "gitlab",
}
_GITLAB_ROUTE_DELIMITER = "-"
_GITLAB_LEGACY_ROUTE_SEGMENTS = frozenset(
    {
        "activity",
        "blob",
        "boards",
        "branches",
        "commit",
        "commits",
        "compare",
        "container_registry",
        "deployments",
        "environments",
        "graphs",
        "issues",
        "jobs",
        "labels",
        "merge_requests",
        "milestones",
        "network",
        "packages",
        "pipelines",
        "project_members",
        "releases",
        "repository",
        "security",
        "settings",
        "snippets",
        "tags",
        "tree",
        "uploads",
        "wikis",
    }
)


@dataclass(frozen=True, slots=True)
class ParsedRepositoryUrl:
    provider: str
    owner: str
    name: str
    canonical_url: str


def _normalize_host(hostname: str | None) -> str:
    if hostname is None:
        raise ValueError("Repository URL must include a supported host.")
    return hostname.lower().removeprefix("www.")


def _parse_path_segments(path: str) -> list[str]:
    segments: list[str] = []
    for raw_segment in path.split("/"):
        if not raw_segment:
            continue
        segment = unquote(raw_segment)
        if not segment or "/" in segment:
            raise ValueError("Repository URL contains an invalid path segment.")
        segments.append(segment)
    return segments


def _strip_git_suffix(name: str) -> str:
    return name[:-4] if name.endswith(".git") else name


def _build_canonical_url(provider: str, owner: str, name: str) -> str:
    path_segments = [*owner.split("/"), name]
    encoded_path = "/".join(quote(segment, safe="") for segment in path_segments)
    return f"https://{provider}.com/{encoded_path}"


def _parse_github_path(segments: list[str]) -> tuple[str, str]:
    if len(segments) < 2:
        raise ValueError("GitHub repository URL must include an owner and repository name.")
    return segments[0], _strip_git_suffix(segments[1])


def _parse_gitlab_path(segments: list[str]) -> tuple[str, str]:
    if _GITLAB_ROUTE_DELIMITER in segments:
        delimiter_index = segments.index(_GITLAB_ROUTE_DELIMITER)
        project_segments = segments[:delimiter_index]
    else:
        legacy_route_index = next(
            (index for index, segment in enumerate(segments[2:], start=2) if segment in _GITLAB_LEGACY_ROUTE_SEGMENTS),
            len(segments),
        )
        project_segments = segments[:legacy_route_index]

    if len(project_segments) < 2:
        raise ValueError("GitLab repository URL must include a namespace and project name.")

    owner_segments = project_segments[:-1]
    return "/".join(owner_segments), _strip_git_suffix(project_segments[-1])


def parse_repository_url(url: str) -> ParsedRepositoryUrl:
    """Normalize a GitHub/GitLab URL to its provider repository identity."""
    parsed = urlsplit(url.strip())
    if parsed.scheme not in {"http", "https"}:
        raise ValueError("Repository URL must use http or https.")
    if parsed.username or parsed.password:
        raise ValueError("Repository URL must not include credentials.")

    host = _normalize_host(parsed.hostname)
    provider = _SUPPORTED_REPO_HOSTS.get(host)
    if provider is None:
        raise ValueError(f"Unsupported repository host: {host}")

    segments = _parse_path_segments(parsed.path)
    if provider == "github":
        owner, name = _parse_github_path(segments)
    elif provider == "gitlab":
        owner, name = _parse_gitlab_path(segments)
    else:
        raise NotImplementedError(f"VCS adapter for '{provider}' is not yet implemented.")

    if not owner or not name:
        raise ValueError("Repository URL must include an owner and repository name.")

    return ParsedRepositoryUrl(
        provider=provider,
        owner=owner,
        name=name,
        canonical_url=_build_canonical_url(provider, owner, name),
    )


def parse_repo_url(url: str) -> tuple[str, str, str]:
    """Extract (provider, owner, name) from a GitHub or GitLab repository URL."""
    parsed = parse_repository_url(url)
    return parsed.provider, parsed.owner, parsed.name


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
    parsed_url = parse_repository_url(url)
    adapter = get_vcs_adapter(parsed_url.provider, session.github_access_token)

    access_token = session.github_access_token if parsed_url.provider == "github" else session.gitlab_access_token
    result = await adapter.probe_repository(parsed_url.owner, parsed_url.name, access_token)

    exists = result.get("exists", False)
    is_private_flag = result.get("private", False)
    is_public = exists and not is_private_flag
    # is_private=True signals the repo exists and is accessible with the stored token
    is_private = exists and is_private_flag
    possibly_private = result.get("possibly_private", False)

    return ProbeResult(
        url=parsed_url.canonical_url,
        provider=parsed_url.provider,
        owner=parsed_url.owner,
        name=parsed_url.name,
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
