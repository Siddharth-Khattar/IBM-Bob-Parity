# ABOUTME: GitHub VCS adapter implementing bounded source ingestion for repository scans.
# ABOUTME: Normalizes GitHub REST payloads into extraction-ready artifact content.

from __future__ import annotations

import base64
import binascii
import re
import urllib.parse

import httpx

from app.db.models.source_artifact import SourceArtifact
from app.logging import get_logger
from app.vcs.adapter import ArtifactPayload, SourceType, build_artifact_content

_logger = get_logger("app.vcs.github")

_GITHUB_API_BASE = "https://api.github.com"
_MAX_CODE_FILE_BYTES = 80_000
_MAX_CODE_TOTAL_BYTES = 600_000
_MAX_TREE_ITEMS = 2_000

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

_SKIPPED_PATH_PARTS = frozenset(
    {
        ".git",
        ".mypy_cache",
        ".next",
        ".pytest_cache",
        ".ruff_cache",
        ".tox",
        ".uv_cache",
        ".venv",
        "__pycache__",
        "build",
        "coverage",
        "dist",
        "node_modules",
        "out",
        "Pods",
        "target",
        "vendor",
        "venv",
    }
)
_TEXT_EXTENSIONS = frozenset(
    {
        ".c",
        ".cc",
        ".cfg",
        ".conf",
        ".cpp",
        ".cs",
        ".css",
        ".go",
        ".graphql",
        ".h",
        ".hpp",
        ".html",
        ".java",
        ".js",
        ".json",
        ".jsx",
        ".kt",
        ".m",
        ".md",
        ".mm",
        ".php",
        ".proto",
        ".py",
        ".rb",
        ".rs",
        ".rst",
        ".scss",
        ".sh",
        ".sql",
        ".swift",
        ".toml",
        ".ts",
        ".tsx",
        ".txt",
        ".xml",
        ".yaml",
        ".yml",
    }
)
_TEXT_FILENAMES = frozenset(
    {
        "dockerfile",
        "makefile",
        "readme",
    }
)


def _build_headers(token: str | None) -> dict[str, str]:
    headers: dict[str, str] = {"Accept": "application/vnd.github+json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return headers


def _string(value: object) -> str:
    return value if isinstance(value, str) else ""


def _nested_string(data: dict[str, object], key: str, nested_key: str) -> str:
    nested = data.get(key)
    if isinstance(nested, dict):
        value = nested.get(nested_key)
        return value if isinstance(value, str) else ""
    return ""


def _user_login(data: dict[str, object]) -> str:
    return _nested_string(data, "user", "login")


def _is_bot_pr(pr_data: dict[str, object]) -> bool:
    """Detect bot-authored or trivial PRs that carry minimal decision signal."""
    login = _user_login(pr_data)

    if login in _BOT_AUTHOR_LOGINS or "[bot]" in login:
        return True

    additions = pr_data.get("additions", 0)
    deletions = pr_data.get("deletions", 0)
    review_comments = pr_data.get("review_comments", 0)
    has_size_signal = isinstance(additions, int) or isinstance(deletions, int) or isinstance(review_comments, int)
    if not has_size_signal:
        return False

    safe_additions = additions if isinstance(additions, int) else 0
    safe_deletions = deletions if isinstance(deletions, int) else 0
    safe_review_comments = review_comments if isinstance(review_comments, int) else 0

    return (safe_additions + safe_deletions) < 10 and safe_review_comments == 0


def _parse_last_page(link_header: str | None) -> int | None:
    """Extract the last page number from a GitHub Link header for count estimation."""
    if not link_header:
        return None
    match = re.search(r'[?&]page=(\d+)[^>]*>;\s*rel="last"', link_header)
    if match:
        return int(match.group(1))
    return None


def _artifact(
    *,
    source_type: SourceType,
    external_id: str,
    url: str,
    title: str,
    body: str,
    author: str,
    created_at: str | None,
    updated_at: str | None,
    provider_metadata: dict[str, object] | None,
    raw: object,
    comments: list[dict[str, object]] | None = None,
) -> ArtifactPayload:
    content = build_artifact_content(
        title=title,
        body=body,
        author=author,
        created_at=created_at,
        updated_at=updated_at,
        source_url=url,
        source_type=source_type,
        provider_metadata=provider_metadata,
        raw=raw,
        comments=comments,
    )
    return ArtifactPayload(
        provider="github",
        source_type=source_type,
        external_id=external_id,
        url=url,
        content=content,
        content_hash=SourceArtifact.compute_hash(content),
    )


def _is_text_path(path: str) -> bool:
    lower_path = path.lower()
    if lower_path.startswith(".env") or "/.env" in lower_path:
        return False
    if lower_path.endswith((".lock", ".min.js", ".map")):
        return False

    parts = frozenset(part for part in lower_path.split("/") if part)
    if parts & {part.lower() for part in _SKIPPED_PATH_PARTS}:
        return False

    filename = lower_path.rsplit("/", maxsplit=1)[-1]
    if filename in _TEXT_FILENAMES:
        return True

    extension = "." + filename.rsplit(".", maxsplit=1)[-1] if "." in filename else ""
    return extension in _TEXT_EXTENSIONS


def _is_docs_path(path: str) -> bool:
    lower_path = path.lower()
    filename = lower_path.rsplit("/", maxsplit=1)[-1]
    return (
        lower_path.startswith(("docs/", "doc/"))
        or filename.startswith(("readme", "contributing", "changelog", "architecture"))
        or (lower_path.startswith(".github/") and filename.endswith(".md"))
    )


def _is_usable_body(body: str) -> bool:
    return bool(body.strip())


def _decode_github_content(data: dict[str, object]) -> str | None:
    if data.get("encoding") != "base64":
        return None
    raw_content = data.get("content")
    if not isinstance(raw_content, str):
        return None
    try:
        decoded = base64.b64decode(raw_content, validate=False)
        if b"\x00" in decoded or len(decoded) > _MAX_CODE_FILE_BYTES:
            return None
        return decoded.decode("utf-8")
    except (binascii.Error, UnicodeDecodeError):
        return None


def _eligible_tree_paths(tree: list[object], *, limit: int, docs_only: bool) -> list[tuple[str, int]]:
    paths: list[tuple[str, int]] = []
    for entry in tree[:_MAX_TREE_ITEMS]:
        if not isinstance(entry, dict):
            continue
        if entry.get("type") != "blob":
            continue

        path = entry.get("path")
        if not isinstance(path, str) or not _is_text_path(path):
            continue
        if docs_only and not _is_docs_path(path):
            continue

        size = entry.get("size")
        safe_size = size if isinstance(size, int) else 0
        if safe_size > _MAX_CODE_FILE_BYTES:
            continue

        paths.append((path, safe_size))
        if len(paths) >= limit:
            break

    return paths


class GitHubAdapter:
    """GitHub implementation of the VCSAdapter Protocol."""

    async def probe_repository(self, owner: str, repo: str, access_token: str | None = None) -> dict[str, object]:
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
            return {}

    async def get_artifact_counts(
        self, owner: str, repo: str, access_token: str | None = None
    ) -> dict[SourceType, int]:
        """Estimate artifact counts using provider pagination and aggregate fields."""
        counts: dict[SourceType, int] = {st: 0 for st in SourceType}

        async with httpx.AsyncClient(headers=_build_headers(access_token), timeout=30.0) as client:
            pr_resp = await client.get(f"{_GITHUB_API_BASE}/repos/{owner}/{repo}/pulls?per_page=1&state=all")
            if pr_resp.status_code == 200:
                last_page = _parse_last_page(pr_resp.headers.get("link"))
                pr_count = last_page if last_page else len(pr_resp.json())
                counts[SourceType.PULL_REQUESTS] = pr_count
                counts[SourceType.REVIEWS] = pr_count

            commit_resp = await client.get(f"{_GITHUB_API_BASE}/repos/{owner}/{repo}/commits?per_page=1")
            if commit_resp.status_code == 200:
                last_page = _parse_last_page(commit_resp.headers.get("link"))
                counts[SourceType.COMMITS] = last_page if last_page else len(commit_resp.json())

            issue_resp = await client.get(f"{_GITHUB_API_BASE}/repos/{owner}/{repo}/issues?per_page=100&state=all")
            if issue_resp.status_code == 200:
                counts[SourceType.ISSUES] = len([issue for issue in issue_resp.json() if "pull_request" not in issue])

            runs_resp = await client.get(f"{_GITHUB_API_BASE}/repos/{owner}/{repo}/actions/runs?per_page=1")
            if runs_resp.status_code == 200:
                runs_data = runs_resp.json()
                total_count = runs_data.get("total_count") if isinstance(runs_data, dict) else None
                counts[SourceType.PIPELINES] = total_count if isinstance(total_count, int) else 0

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
            if not isinstance(pr, dict) or _is_bot_pr(pr):
                continue

            body = _string(pr.get("body"))
            if not _is_usable_body(body):
                continue
            html_url = _string(pr.get("html_url"))
            content_metadata = {
                "state": _string(pr.get("state")),
                "merged_at": pr.get("merged_at"),
                "additions": pr.get("additions", 0),
                "deletions": pr.get("deletions", 0),
                "review_comments": pr.get("review_comments", 0),
            }
            artifacts.append(
                _artifact(
                    source_type=SourceType.PULL_REQUESTS,
                    external_id=str(pr["number"]),
                    url=html_url,
                    title=_string(pr.get("title")),
                    body=body,
                    author=_user_login(pr),
                    created_at=_string(pr.get("created_at")) or None,
                    updated_at=_string(pr.get("updated_at")) or None,
                    provider_metadata=content_metadata,
                    raw=pr,
                )
            )

        _logger.info("fetched_pull_requests", owner=owner, repo=repo, count=len(artifacts))
        return artifacts

    async def fetch_code(
        self, owner: str, repo: str, access_token: str | None = None, limit: int = 20
    ) -> list[ArtifactPayload]:
        """Fetch bounded text file content from the default branch."""
        return await self._fetch_repository_files(
            owner=owner,
            repo=repo,
            access_token=access_token,
            limit=limit,
            source_type=SourceType.CODE,
            docs_only=False,
        )

    async def fetch_reviews(
        self, owner: str, repo: str, access_token: str | None = None, limit: int = 20
    ) -> list[ArtifactPayload]:
        """Fetch pull request review bodies and review comments."""
        artifacts: list[ArtifactPayload] = []

        async with httpx.AsyncClient(headers=_build_headers(access_token), timeout=30.0) as client:
            pulls_url = (
                f"{_GITHUB_API_BASE}/repos/{owner}/{repo}/pulls?per_page={limit}&state=all&sort=updated&direction=desc"
            )
            pulls_resp = await client.get(pulls_url)
            pulls_resp.raise_for_status()
            pulls = pulls_resp.json()

            for pr in pulls:
                if not isinstance(pr, dict) or len(artifacts) >= limit:
                    continue
                pr_number = pr.get("number")
                if not isinstance(pr_number, int):
                    continue

                reviews_url = f"{_GITHUB_API_BASE}/repos/{owner}/{repo}/pulls/{pr_number}/reviews?per_page=100"
                reviews_resp = await client.get(reviews_url)
                reviews_resp.raise_for_status()
                reviews = reviews_resp.json()

                for review in reviews:
                    if not isinstance(review, dict) or len(artifacts) >= limit:
                        continue
                    review_id = review.get("id")
                    if not isinstance(review_id, int):
                        continue

                    comments_url = (
                        f"{_GITHUB_API_BASE}/repos/{owner}/{repo}/pulls/{pr_number}/reviews/{review_id}/comments"
                        "?per_page=100"
                    )
                    comments_resp = await client.get(comments_url)
                    comments_resp.raise_for_status()
                    raw_comments = comments_resp.json()
                    comments: list[dict[str, object]] = [
                        {
                            "author": _user_login(comment),
                            "body": _string(comment.get("body")),
                            "created_at": _string(comment.get("created_at")),
                            "updated_at": _string(comment.get("updated_at")),
                            "source_url": _string(comment.get("html_url")),
                            "path": _string(comment.get("path")),
                        }
                        for comment in raw_comments
                        if isinstance(comment, dict) and _string(comment.get("body"))
                    ]

                    review_body = _string(review.get("body"))
                    comment_body = "\n\n".join(
                        f"{comment['author']}: {comment['body']}" for comment in comments if comment.get("body")
                    )
                    body = "\n\n".join(part for part in (review_body, comment_body) if part)
                    if not _is_usable_body(body):
                        continue

                    state = _string(review.get("state"))
                    html_url = _string(review.get("html_url")) or _string(pr.get("html_url"))
                    artifacts.append(
                        _artifact(
                            source_type=SourceType.REVIEWS,
                            external_id=f"pr-{pr_number}-review-{review_id}",
                            url=html_url,
                            title=f"PR #{pr_number} review {state}".strip(),
                            body=body,
                            author=_user_login(review),
                            created_at=_string(review.get("submitted_at")) or _string(review.get("created_at")) or None,
                            updated_at=_string(review.get("updated_at")) or None,
                            provider_metadata={"pull_request_number": pr_number, "state": state},
                            raw={"review": review, "comments": raw_comments},
                            comments=comments,
                        )
                    )

        _logger.info("fetched_reviews", owner=owner, repo=repo, count=len(artifacts))
        return artifacts

    async def fetch_commits(
        self, owner: str, repo: str, access_token: str | None = None, limit: int = 30
    ) -> list[ArtifactPayload]:
        """Fetch recent commits."""
        artifacts: list[ArtifactPayload] = []

        async with httpx.AsyncClient(headers=_build_headers(access_token), timeout=30.0) as client:
            url = f"{_GITHUB_API_BASE}/repos/{owner}/{repo}/commits?per_page={limit}"
            r = await client.get(url)
            r.raise_for_status()
            commits = r.json()

        for commit in commits:
            if not isinstance(commit, dict):
                continue
            commit_data = commit.get("commit")
            safe_commit_data = commit_data if isinstance(commit_data, dict) else {}
            author_data = safe_commit_data.get("author")
            safe_author_data = author_data if isinstance(author_data, dict) else {}
            message = _string(safe_commit_data.get("message"))
            sha = _string(commit.get("sha"))
            html_url = _string(commit.get("html_url"))
            if not _is_usable_body(message):
                continue

            artifacts.append(
                _artifact(
                    source_type=SourceType.COMMITS,
                    external_id=sha,
                    url=html_url,
                    title=message.splitlines()[0] if message else sha,
                    body=message,
                    author=_string(safe_author_data.get("name")),
                    created_at=_string(safe_author_data.get("date")) or None,
                    updated_at=_string(safe_author_data.get("date")) or None,
                    provider_metadata={"sha": sha, "stats": commit.get("stats", {})},
                    raw=commit,
                )
            )

        _logger.info("fetched_commits", owner=owner, repo=repo, count=len(artifacts))
        return artifacts

    async def fetch_issues(
        self, owner: str, repo: str, access_token: str | None = None, limit: int = 30
    ) -> list[ArtifactPayload]:
        """Fetch real GitHub issues, excluding pull requests returned by the issues API."""
        artifacts: list[ArtifactPayload] = []

        async with httpx.AsyncClient(headers=_build_headers(access_token), timeout=30.0) as client:
            params = f"per_page={limit}&state=all&sort=created&direction=desc"
            url = f"{_GITHUB_API_BASE}/repos/{owner}/{repo}/issues?{params}"
            r = await client.get(url)
            r.raise_for_status()
            issues = r.json()

        for issue in issues:
            if not isinstance(issue, dict) or "pull_request" in issue:
                continue
            html_url = _string(issue.get("html_url"))
            body = _string(issue.get("body"))
            if not _is_usable_body(body):
                continue
            artifacts.append(
                _artifact(
                    source_type=SourceType.ISSUES,
                    external_id=str(issue["number"]),
                    url=html_url,
                    title=_string(issue.get("title")),
                    body=body,
                    author=_user_login(issue),
                    created_at=_string(issue.get("created_at")) or None,
                    updated_at=_string(issue.get("updated_at")) or None,
                    provider_metadata={
                        "state": _string(issue.get("state")),
                        "labels": issue.get("labels", []),
                        "comments": issue.get("comments", 0),
                    },
                    raw=issue,
                )
            )

        _logger.info("fetched_issues", owner=owner, repo=repo, count=len(artifacts))
        return artifacts

    async def fetch_wiki(
        self, owner: str, repo: str, access_token: str | None = None, limit: int = 50
    ) -> list[ArtifactPayload]:
        """Fetch repository docs as a truthful GitHub wiki fallback."""
        return await self._fetch_repository_files(
            owner=owner,
            repo=repo,
            access_token=access_token,
            limit=limit,
            source_type=SourceType.WIKI,
            docs_only=True,
        )

    async def fetch_pipelines(
        self, owner: str, repo: str, access_token: str | None = None, limit: int = 20
    ) -> list[ArtifactPayload]:
        """Fetch GitHub Actions workflow runs and job metadata."""
        artifacts: list[ArtifactPayload] = []

        async with httpx.AsyncClient(headers=_build_headers(access_token), timeout=30.0) as client:
            runs_url = f"{_GITHUB_API_BASE}/repos/{owner}/{repo}/actions/runs?per_page={limit}"
            runs_resp = await client.get(runs_url)
            runs_resp.raise_for_status()
            runs_data = runs_resp.json()
            workflow_runs = runs_data.get("workflow_runs", []) if isinstance(runs_data, dict) else []

            for run in workflow_runs:
                if not isinstance(run, dict) or len(artifacts) >= limit:
                    continue
                run_id = run.get("id")
                if not isinstance(run_id, int):
                    continue
                jobs_url = f"{_GITHUB_API_BASE}/repos/{owner}/{repo}/actions/runs/{run_id}/jobs?per_page=100"
                jobs_resp = await client.get(jobs_url)
                jobs_resp.raise_for_status()
                jobs_data = jobs_resp.json()
                jobs = jobs_data.get("jobs", []) if isinstance(jobs_data, dict) else []
                job_lines = [
                    f"{_string(job.get('name'))}: {_string(job.get('status'))}/{_string(job.get('conclusion'))}"
                    for job in jobs
                    if isinstance(job, dict)
                ]
                body = "\n".join(
                    [
                        f"Workflow: {_string(run.get('name'))}",
                        f"Event: {_string(run.get('event'))}",
                        f"Status: {_string(run.get('status'))}",
                        f"Conclusion: {_string(run.get('conclusion'))}",
                        "Jobs:",
                        *job_lines,
                    ]
                )
                html_url = _string(run.get("html_url"))
                artifacts.append(
                    _artifact(
                        source_type=SourceType.PIPELINES,
                        external_id=str(run_id),
                        url=html_url,
                        title=_string(run.get("display_title")) or _string(run.get("name")) or f"Workflow run {run_id}",
                        body=body,
                        author=_nested_string(run, "actor", "login"),
                        created_at=_string(run.get("created_at")) or None,
                        updated_at=_string(run.get("updated_at")) or None,
                        provider_metadata={
                            "status": _string(run.get("status")),
                            "conclusion": _string(run.get("conclusion")),
                            "event": _string(run.get("event")),
                            "job_count": len(jobs) if isinstance(jobs, list) else 0,
                        },
                        raw={"workflow_run": run, "jobs": jobs},
                    )
                )

        _logger.info("fetched_pipelines", owner=owner, repo=repo, count=len(artifacts))
        return artifacts

    async def _fetch_repository_files(
        self,
        *,
        owner: str,
        repo: str,
        access_token: str | None,
        limit: int,
        source_type: SourceType,
        docs_only: bool,
    ) -> list[ArtifactPayload]:
        artifacts: list[ArtifactPayload] = []
        total_bytes = 0

        async with httpx.AsyncClient(headers=_build_headers(access_token), timeout=30.0) as client:
            repo_url = f"{_GITHUB_API_BASE}/repos/{owner}/{repo}"
            repo_resp = await client.get(repo_url)
            repo_resp.raise_for_status()
            repo_data = repo_resp.json()
            default_branch = _string(repo_data.get("default_branch")) if isinstance(repo_data, dict) else ""
            if not default_branch:
                return []

            tree_url = f"{_GITHUB_API_BASE}/repos/{owner}/{repo}/git/trees/{default_branch}?recursive=1"
            tree_resp = await client.get(tree_url)
            tree_resp.raise_for_status()
            tree_data = tree_resp.json()
            tree = tree_data.get("tree", []) if isinstance(tree_data, dict) else []
            paths = _eligible_tree_paths(tree if isinstance(tree, list) else [], limit=limit, docs_only=docs_only)

            for path, declared_size in paths:
                if total_bytes + declared_size > _MAX_CODE_TOTAL_BYTES:
                    break
                encoded_path = urllib.parse.quote(path, safe="/")
                content_url = f"{_GITHUB_API_BASE}/repos/{owner}/{repo}/contents/{encoded_path}?ref={default_branch}"
                content_resp = await client.get(content_url)
                content_resp.raise_for_status()
                content_data = content_resp.json()
                if not isinstance(content_data, dict):
                    continue
                body = _decode_github_content(content_data)
                if body is None:
                    continue
                body_bytes = len(body.encode("utf-8"))
                if total_bytes + body_bytes > _MAX_CODE_TOTAL_BYTES:
                    break
                total_bytes += body_bytes

                html_url = _string(content_data.get("html_url"))
                metadata: dict[str, object] = {
                    "path": path,
                    "default_branch": default_branch,
                    "bytes": body_bytes,
                    "provider_backed_wiki": False,
                }
                if source_type == SourceType.WIKI:
                    metadata.update(
                        {
                            "artifact_kind": "repository_docs_fallback",
                            "fallback_reason": "GitHub REST does not expose repository wiki page content.",
                        }
                    )
                artifacts.append(
                    _artifact(
                        source_type=source_type,
                        external_id=f"{default_branch}:{path}",
                        url=html_url,
                        title=path,
                        body=body,
                        author="",
                        created_at=None,
                        updated_at=None,
                        provider_metadata=metadata,
                        raw={"tree_entry": {"path": path, "size": declared_size}, "content": content_data},
                    )
                )

        _logger.info("fetched_repository_files", owner=owner, repo=repo, source_type=source_type, count=len(artifacts))
        return artifacts
