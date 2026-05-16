# ABOUTME: GitHub VCS adapter implementing the VCSAdapter Protocol for public/private repo access.
# ABOUTME: Handles PR/commit fetching with bot filtering, probe, and best-effort count estimation.

from __future__ import annotations

import re

import httpx

from app.db.models.source_artifact import SourceArtifact
from app.logging import get_logger
from app.vcs.adapter import ArtifactPayload, SourceType

_logger = get_logger("app.vcs.github")

_GITHUB_API_BASE = "https://api.github.com"

_BOT_AUTHOR_LOGINS = frozenset(
    {
        "dependabot[bot]",
        "renovate[bot]",
        "renovate",
        "github-actions[bot]",
        "semantic-release-bot",
        "snyk-bot",
    }
)


def _build_headers(token: str | None) -> dict[str, str]:
    headers: dict[str, str] = {"Accept": "application/vnd.github+json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return headers


def _is_bot_pr(pr_data: dict) -> bool:
    """Detect bot-authored or trivial PRs that carry minimal decision signal."""
    user = pr_data.get("user", {}) or {}
    login = user.get("login", "")

    if login in _BOT_AUTHOR_LOGINS or "[bot]" in login:
        return True

    additions = pr_data.get("additions", 0) or 0
    deletions = pr_data.get("deletions", 0) or 0
    review_comments = pr_data.get("review_comments", 0) or 0

    return (additions + deletions) < 10 and review_comments == 0


def _parse_last_page(link_header: str | None) -> int | None:
    """Extract the last page number from a GitHub Link header for count estimation."""
    if not link_header:
        return None
    match = re.search(r'[?&]page=(\d+)[^>]*>;\s*rel="last"', link_header)
    if match:
        return int(match.group(1))
    return None


class GitHubAdapter:
    """GitHub implementation of the VCSAdapter Protocol."""

    async def probe_repository(self, owner: str, repo: str, access_token: str | None = None) -> dict:
        """Probe whether a repository exists and its visibility."""
        async with httpx.AsyncClient(headers=_build_headers(access_token), timeout=30.0) as client:
            url = f"{_GITHUB_API_BASE}/repos/{owner}/{repo}"
            r = await client.get(url)

            if r.status_code == 200:
                data = r.json()
                return {
                    "exists": True,
                    "private": data["private"],
                    "default_branch": data["default_branch"],
                }
            if r.status_code == 404:
                return {
                    "exists": False,
                    "possibly_private": access_token is None,
                }

            r.raise_for_status()
            return {}  # unreachable, but satisfies type checker

    async def get_artifact_counts(
        self, owner: str, repo: str, access_token: str | None = None
    ) -> dict[SourceType, int]:
        """Estimate artifact counts using Link header pagination (best-effort)."""
        counts: dict[SourceType, int] = {st: 0 for st in SourceType}

        async with httpx.AsyncClient(headers=_build_headers(access_token), timeout=30.0) as client:
            # Estimate PR count
            pr_url = f"{_GITHUB_API_BASE}/repos/{owner}/{repo}/pulls?per_page=1&state=all"
            pr_resp = await client.get(pr_url)
            if pr_resp.status_code == 200:
                last_page = _parse_last_page(pr_resp.headers.get("link"))
                counts[SourceType.PULL_REQUESTS] = last_page if last_page else len(pr_resp.json())

            # Estimate commit count
            commit_url = f"{_GITHUB_API_BASE}/repos/{owner}/{repo}/commits?per_page=1"
            commit_resp = await client.get(commit_url)
            if commit_resp.status_code == 200:
                last_page = _parse_last_page(commit_resp.headers.get("link"))
                counts[SourceType.COMMITS] = last_page if last_page else len(commit_resp.json())

        return counts

    async def fetch_pull_requests(
        self, owner: str, repo: str, access_token: str | None = None, limit: int = 20
    ) -> list[ArtifactPayload]:
        """Fetch recent PRs, filtering out bot and trivial contributions."""
        artifacts: list[ArtifactPayload] = []

        async with httpx.AsyncClient(headers=_build_headers(access_token), timeout=30.0) as client:
            params = f"per_page={limit}&state=all&sort=created&direction=desc"
            url = f"{_GITHUB_API_BASE}/repos/{owner}/{repo}/pulls?{params}"
            r = await client.get(url)
            r.raise_for_status()
            pulls = r.json()

        for pr in pulls:
            if _is_bot_pr(pr):
                continue

            content = {
                "title": pr.get("title", ""),
                "body": pr.get("body", ""),
                "user": (pr.get("user") or {}).get("login", ""),
                "state": pr.get("state", ""),
                "created_at": pr.get("created_at", ""),
                "merged_at": pr.get("merged_at"),
                "additions": pr.get("additions", 0),
                "deletions": pr.get("deletions", 0),
                "review_comments": pr.get("review_comments", 0),
            }

            artifacts.append(
                ArtifactPayload(
                    provider="github",
                    source_type=SourceType.PULL_REQUESTS,
                    external_id=str(pr["number"]),
                    url=pr["html_url"],
                    content=content,
                    content_hash=SourceArtifact.compute_hash(content),
                )
            )

        _logger.info("fetched_pull_requests", owner=owner, repo=repo, count=len(artifacts))
        return artifacts

    async def fetch_commits(
        self, owner: str, repo: str, access_token: str | None = None, limit: int = 30
    ) -> list[ArtifactPayload]:
        """Fetch recent commits (newest-first; no sort param per GitHub API)."""
        artifacts: list[ArtifactPayload] = []

        async with httpx.AsyncClient(headers=_build_headers(access_token), timeout=30.0) as client:
            url = f"{_GITHUB_API_BASE}/repos/{owner}/{repo}/commits?per_page={limit}"
            r = await client.get(url)
            r.raise_for_status()
            commits = r.json()

        for commit in commits:
            content = {
                "sha": commit["sha"],
                "message": commit.get("commit", {}).get("message", ""),
                "author": commit.get("commit", {}).get("author", {}).get("name", ""),
                "date": commit.get("commit", {}).get("author", {}).get("date", ""),
                "stats": commit.get("stats", {}),
            }

            artifacts.append(
                ArtifactPayload(
                    provider="github",
                    source_type=SourceType.COMMITS,
                    external_id=commit["sha"],
                    url=commit.get("html_url", ""),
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
