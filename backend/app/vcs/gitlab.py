# ABOUTME: GitLab VCS adapter implementing the VCSAdapter Protocol for MR and commit ingestion.
# ABOUTME: Mirrors GitHubAdapter structure with GitLab-specific API paths, response shapes, and bot filtering.

from __future__ import annotations

import re
import urllib.parse

import httpx

from app.db.models.source_artifact import SourceArtifact
from app.logging import get_logger
from app.vcs.adapter import ArtifactPayload, SourceType

_logger = get_logger("app.vcs.gitlab")

_GITLAB_API_BASE = "https://gitlab.com/api/v4"

_GITLAB_BOT_AUTHOR_NAMES = frozenset(
    {
        "renovate-bot",
        "dependabot",
        "gitlab-bot",
        "project_bot",
    }
)


def _build_headers(token: str | None) -> dict[str, str]:
    headers: dict[str, str] = {"Accept": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return headers


def _get_encoded_path(owner: str, name: str) -> str:
    """URL-encode the full project path for use in GitLab API endpoints."""
    return urllib.parse.quote(f"{owner}/{name}", safe="")


def _is_bot_mr(mr_data: dict) -> bool:
    """Detect bot-authored or trivial MRs that carry minimal decision signal."""
    author = mr_data.get("author", {}) or {}
    username = author.get("username", "")

    if username in _GITLAB_BOT_AUTHOR_NAMES or username.endswith("-bot"):
        return True

    changes_count = mr_data.get("changes_count")
    # GitLab returns changes_count as a string (e.g., "5") or None
    try:
        changes = int(changes_count) if changes_count is not None else 0
    except (ValueError, TypeError):
        changes = 0

    user_notes_count = mr_data.get("user_notes_count", 0) or 0

    return changes < 10 and user_notes_count == 0


def _parse_last_page(link_header: str | None) -> int | None:
    """Extract the last page number from a GitLab Link header for count estimation.

    GitLab uses the same RFC 5988 Link header format as GitHub:
    <url?page=N>; rel="last"
    """
    if not link_header:
        return None
    match = re.search(r'[?&]page=(\d+)[^>]*>;\s*rel="last"', link_header)
    if match:
        return int(match.group(1))
    return None


class GitLabAdapter:
    """GitLab implementation of the VCSAdapter Protocol."""

    async def probe_repository(self, owner: str, repo: str, access_token: str | None = None) -> dict:
        """Probe whether a GitLab project exists and its visibility.

        Handles both 403 and 404 as possibly_private per RESEARCH.md Open Questions #1:
        GitLab may return either status code for unauthenticated access to private projects.
        """
        encoded_path = _get_encoded_path(owner, repo)

        async with httpx.AsyncClient(headers=_build_headers(access_token), timeout=30.0) as client:
            url = f"{_GITLAB_API_BASE}/projects/{encoded_path}"
            r = await client.get(url)

            if r.status_code == 200:
                data = r.json()
                return {
                    "exists": True,
                    "private": data.get("visibility") != "public",
                    "default_branch": data.get("default_branch", "main"),
                }
            if r.status_code in (403, 404):
                return {
                    "exists": False,
                    "possibly_private": access_token is None,
                }

            r.raise_for_status()
            return {}  # unreachable, but satisfies type checker

    async def get_artifact_counts(
        self, owner: str, repo: str, access_token: str | None = None
    ) -> dict[SourceType, int]:
        """Estimate artifact counts using Link header pagination (best-effort).

        Mirrors GitHubAdapter: requests per_page=1 and reads the "last" page from
        the Link header to estimate totals without fetching all records.
        """
        counts: dict[SourceType, int] = {st: 0 for st in SourceType}
        encoded_path = _get_encoded_path(owner, repo)

        async with httpx.AsyncClient(headers=_build_headers(access_token), timeout=30.0) as client:
            # Estimate MR count
            mr_url = f"{_GITLAB_API_BASE}/projects/{encoded_path}/merge_requests?per_page=1&state=all"
            mr_resp = await client.get(mr_url)
            if mr_resp.status_code == 200:
                last_page = _parse_last_page(mr_resp.headers.get("link"))
                counts[SourceType.PULL_REQUESTS] = last_page if last_page else len(mr_resp.json())

            # Estimate commit count
            commit_url = f"{_GITLAB_API_BASE}/projects/{encoded_path}/repository/commits?per_page=1"
            commit_resp = await client.get(commit_url)
            if commit_resp.status_code == 200:
                last_page = _parse_last_page(commit_resp.headers.get("link"))
                counts[SourceType.COMMITS] = last_page if last_page else len(commit_resp.json())

        return counts

    async def fetch_pull_requests(
        self, owner: str, repo: str, access_token: str | None = None, limit: int = 20
    ) -> list[ArtifactPayload]:
        """Fetch recent merge requests, filtering out bot and trivial contributions."""
        artifacts: list[ArtifactPayload] = []
        encoded_path = _get_encoded_path(owner, repo)

        async with httpx.AsyncClient(headers=_build_headers(access_token), timeout=30.0) as client:
            params = f"per_page={limit}&state=all&order_by=created_at&sort=desc"
            url = f"{_GITLAB_API_BASE}/projects/{encoded_path}/merge_requests?{params}"
            r = await client.get(url)
            r.raise_for_status()
            merge_requests = r.json()

        for mr in merge_requests:
            if _is_bot_mr(mr):
                continue

            author = mr.get("author", {}) or {}
            content = {
                "title": mr.get("title", ""),
                "description": mr.get("description", ""),
                "state": mr.get("state", ""),
                "author": author.get("username", ""),
                "created_at": mr.get("created_at", ""),
                "merged_at": mr.get("merged_at"),
            }

            artifacts.append(
                ArtifactPayload(
                    provider="gitlab",
                    source_type=SourceType.PULL_REQUESTS,
                    external_id=str(mr["iid"]),
                    url=mr.get("web_url", ""),
                    content=content,
                    content_hash=SourceArtifact.compute_hash(content),
                )
            )

        _logger.info("fetched_merge_requests", owner=owner, repo=repo, count=len(artifacts))
        return artifacts

    async def fetch_commits(
        self, owner: str, repo: str, access_token: str | None = None, limit: int = 30
    ) -> list[ArtifactPayload]:
        """Fetch recent commits (newest-first via GitLab default ordering)."""
        artifacts: list[ArtifactPayload] = []
        encoded_path = _get_encoded_path(owner, repo)

        async with httpx.AsyncClient(headers=_build_headers(access_token), timeout=30.0) as client:
            url = f"{_GITLAB_API_BASE}/projects/{encoded_path}/repository/commits?per_page={limit}"
            r = await client.get(url)
            r.raise_for_status()
            commits = r.json()

        for commit in commits:
            content = {
                "id": commit.get("id", ""),
                "short_id": commit.get("short_id", ""),
                "title": commit.get("title", ""),
                "message": commit.get("message", ""),
                "author_name": commit.get("author_name", ""),
                "committed_date": commit.get("committed_date", ""),
            }

            artifacts.append(
                ArtifactPayload(
                    provider="gitlab",
                    source_type=SourceType.COMMITS,
                    external_id=commit.get("id", ""),
                    url=commit.get("web_url", ""),
                    content=content,
                    content_hash=SourceArtifact.compute_hash(content),
                )
            )

        _logger.info("fetched_commits", owner=owner, repo=repo, count=len(artifacts))
        return artifacts

    async def fetch_issues(
        self, owner: str, repo: str, access_token: str | None = None, limit: int = 30
    ) -> list[ArtifactPayload]:
        """Stub: issues fetching is not yet implemented."""
        return []

    async def fetch_wiki(
        self, owner: str, repo: str, access_token: str | None = None, limit: int = 50
    ) -> list[ArtifactPayload]:
        """Stub: wiki fetching is not yet implemented."""
        return []

    async def fetch_pipelines(
        self, owner: str, repo: str, access_token: str | None = None, limit: int = 20
    ) -> list[ArtifactPayload]:
        """Stub: pipelines fetching is not yet implemented."""
        return []
