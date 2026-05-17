# ABOUTME: GitLab VCS adapter implementing bounded source ingestion for repository scans.
# ABOUTME: Normalizes GitLab REST payloads into extraction-ready artifact content.

from __future__ import annotations

import re
import urllib.parse

import httpx

from app.db.models.source_artifact import SourceArtifact
from app.logging import get_logger
from app.vcs.adapter import ArtifactPayload, SourceType, build_artifact_content

_logger = get_logger("app.vcs.gitlab")

_GITLAB_API_BASE = "https://gitlab.com/api/v4"
_MAX_CODE_FILE_BYTES = 80_000
_MAX_CODE_TOTAL_BYTES = 600_000
_MAX_TREE_ITEMS = 2_000

_GITLAB_BOT_AUTHOR_NAMES = frozenset(
    {
        "renovate-bot",
        "dependabot",
        "gitlab-bot",
        "project_bot",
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
        "pods",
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
_TEXT_FILENAMES = frozenset({"dockerfile", "makefile", "readme"})


def _build_headers(token: str | None) -> dict[str, str]:
    headers: dict[str, str] = {"Accept": "application/json"}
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


def _get_encoded_path(owner: str, name: str) -> str:
    """URL-encode the full project path for use in GitLab API endpoints."""
    return urllib.parse.quote(f"{owner}/{name}", safe="")


def _is_bot_mr(mr_data: dict[str, object]) -> bool:
    """Detect bot-authored or trivial MRs that carry minimal decision signal."""
    username = _nested_string(mr_data, "author", "username")

    if username in _GITLAB_BOT_AUTHOR_NAMES or username.endswith("-bot"):
        return True

    changes_count = mr_data.get("changes_count")
    if changes_count is None:
        return False

    if isinstance(changes_count, int):
        changes = changes_count
    elif isinstance(changes_count, str):
        try:
            changes = int(changes_count)
        except ValueError:
            changes = 0
    else:
        changes = 0

    user_notes_count = mr_data.get("user_notes_count", 0)
    safe_user_notes_count = user_notes_count if isinstance(user_notes_count, int) else 0

    return changes < 10 and safe_user_notes_count == 0


def _parse_last_page(link_header: str | None) -> int | None:
    """Extract the last page number from a GitLab Link header for count estimation."""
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
        provider="gitlab",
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
    if parts & _SKIPPED_PATH_PARTS:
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
        or (lower_path.startswith(".gitlab/") and filename.endswith(".md"))
    )


def _is_usable_body(body: str) -> bool:
    return bool(body.strip())


def _decode_raw_text(content: bytes) -> str | None:
    if b"\x00" in content or len(content) > _MAX_CODE_FILE_BYTES:
        return None
    try:
        return content.decode("utf-8")
    except UnicodeDecodeError:
        return None


def _eligible_tree_paths(tree: list[object], *, limit: int, docs_only: bool) -> list[str]:
    paths: list[str] = []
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
        paths.append(path)
        if len(paths) >= limit:
            break
    return paths


class GitLabAdapter:
    """GitLab implementation of the VCSAdapter Protocol."""

    async def probe_repository(self, owner: str, repo: str, access_token: str | None = None) -> dict[str, object]:
        """Probe whether a GitLab project exists and its visibility."""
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
            return {}

    async def get_artifact_counts(
        self, owner: str, repo: str, access_token: str | None = None
    ) -> dict[SourceType, int]:
        """Estimate artifact counts using Link header pagination where available."""
        counts: dict[SourceType, int] = {st: 0 for st in SourceType}
        encoded_path = _get_encoded_path(owner, repo)

        async with httpx.AsyncClient(headers=_build_headers(access_token), timeout=30.0) as client:
            mr_resp = await client.get(
                f"{_GITLAB_API_BASE}/projects/{encoded_path}/merge_requests?per_page=1&state=all"
            )
            if mr_resp.status_code == 200:
                last_page = _parse_last_page(mr_resp.headers.get("link"))
                mr_count = last_page if last_page else len(mr_resp.json())
                counts[SourceType.PULL_REQUESTS] = mr_count
                counts[SourceType.REVIEWS] = mr_count

            commit_resp = await client.get(f"{_GITLAB_API_BASE}/projects/{encoded_path}/repository/commits?per_page=1")
            if commit_resp.status_code == 200:
                last_page = _parse_last_page(commit_resp.headers.get("link"))
                counts[SourceType.COMMITS] = last_page if last_page else len(commit_resp.json())

            issue_resp = await client.get(f"{_GITLAB_API_BASE}/projects/{encoded_path}/issues?per_page=1&state=all")
            if issue_resp.status_code == 200:
                last_page = _parse_last_page(issue_resp.headers.get("link"))
                counts[SourceType.ISSUES] = last_page if last_page else len(issue_resp.json())

            wiki_resp = await client.get(f"{_GITLAB_API_BASE}/projects/{encoded_path}/wikis?per_page=1")
            if wiki_resp.status_code == 200:
                last_page = _parse_last_page(wiki_resp.headers.get("link"))
                counts[SourceType.WIKI] = last_page if last_page else len(wiki_resp.json())

            pipeline_resp = await client.get(f"{_GITLAB_API_BASE}/projects/{encoded_path}/pipelines?per_page=1")
            if pipeline_resp.status_code == 200:
                last_page = _parse_last_page(pipeline_resp.headers.get("link"))
                counts[SourceType.PIPELINES] = last_page if last_page else len(pipeline_resp.json())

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
            if not isinstance(mr, dict) or _is_bot_mr(mr):
                continue

            html_url = _string(mr.get("web_url"))
            description = _string(mr.get("description"))
            if not _is_usable_body(description):
                continue
            artifacts.append(
                _artifact(
                    source_type=SourceType.PULL_REQUESTS,
                    external_id=str(mr["iid"]),
                    url=html_url,
                    title=_string(mr.get("title")),
                    body=description,
                    author=_nested_string(mr, "author", "username"),
                    created_at=_string(mr.get("created_at")) or None,
                    updated_at=_string(mr.get("updated_at")) or None,
                    provider_metadata={
                        "state": _string(mr.get("state")),
                        "merged_at": mr.get("merged_at"),
                        "changes_count": mr.get("changes_count"),
                        "user_notes_count": mr.get("user_notes_count", 0),
                    },
                    raw=mr,
                )
            )

        _logger.info("fetched_merge_requests", owner=owner, repo=repo, count=len(artifacts))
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
        """Fetch merge request discussion notes with review text."""
        artifacts: list[ArtifactPayload] = []
        encoded_path = _get_encoded_path(owner, repo)

        async with httpx.AsyncClient(headers=_build_headers(access_token), timeout=30.0) as client:
            mr_url = (
                f"{_GITLAB_API_BASE}/projects/{encoded_path}/merge_requests"
                f"?per_page={limit}&state=all&order_by=updated_at&sort=desc"
            )
            mr_resp = await client.get(mr_url)
            mr_resp.raise_for_status()
            merge_requests = mr_resp.json()

            for mr in merge_requests:
                if not isinstance(mr, dict) or len(artifacts) >= limit:
                    continue
                iid = mr.get("iid")
                if not isinstance(iid, int):
                    continue

                discussions_url = (
                    f"{_GITLAB_API_BASE}/projects/{encoded_path}/merge_requests/{iid}/discussions?per_page=100"
                )
                discussions_resp = await client.get(discussions_url)
                discussions_resp.raise_for_status()
                discussions = discussions_resp.json()

                for discussion in discussions:
                    if not isinstance(discussion, dict) or len(artifacts) >= limit:
                        continue
                    raw_notes = discussion.get("notes", [])
                    notes = raw_notes if isinstance(raw_notes, list) else []
                    comments = [
                        {
                            "author": _nested_string(note, "author", "username"),
                            "body": _string(note.get("body")),
                            "created_at": _string(note.get("created_at")),
                            "updated_at": _string(note.get("updated_at")),
                            "source_url": _string(note.get("url")),
                            "system": note.get("system", False),
                        }
                        for note in notes
                        if isinstance(note, dict) and _string(note.get("body"))
                    ]
                    body = "\n\n".join(
                        f"{comment['author']}: {comment['body']}" for comment in comments if comment.get("body")
                    )
                    if not body:
                        continue

                    discussion_id = _string(discussion.get("id")) or f"mr-{iid}-discussion-{len(artifacts)}"
                    artifacts.append(
                        _artifact(
                            source_type=SourceType.REVIEWS,
                            external_id=f"mr-{iid}-discussion-{discussion_id}",
                            url=_string(mr.get("web_url")),
                            title=f"MR !{iid} discussion",
                            body=body,
                            author=_string(comments[0].get("author")) if comments else "",
                            created_at=_string(comments[0].get("created_at")) or None if comments else None,
                            updated_at=_string(comments[-1].get("updated_at")) or None if comments else None,
                            provider_metadata={
                                "merge_request_iid": iid,
                                "individual_note": discussion.get("individual_note"),
                            },
                            raw=discussion,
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
        encoded_path = _get_encoded_path(owner, repo)

        async with httpx.AsyncClient(headers=_build_headers(access_token), timeout=30.0) as client:
            url = f"{_GITLAB_API_BASE}/projects/{encoded_path}/repository/commits?per_page={limit}"
            r = await client.get(url)
            r.raise_for_status()
            commits = r.json()

        for commit in commits:
            if not isinstance(commit, dict):
                continue
            commit_id = _string(commit.get("id"))
            message = _string(commit.get("message"))
            if not _is_usable_body(message):
                continue
            title = _string(commit.get("title")) or message.splitlines()[0] or commit_id
            artifacts.append(
                _artifact(
                    source_type=SourceType.COMMITS,
                    external_id=commit_id,
                    url=_string(commit.get("web_url")),
                    title=title,
                    body=message,
                    author=_string(commit.get("author_name")),
                    created_at=_string(commit.get("committed_date")) or None,
                    updated_at=_string(commit.get("committed_date")) or None,
                    provider_metadata={"id": commit_id, "short_id": _string(commit.get("short_id"))},
                    raw=commit,
                )
            )

        _logger.info("fetched_commits", owner=owner, repo=repo, count=len(artifacts))
        return artifacts

    async def fetch_issues(
        self, owner: str, repo: str, access_token: str | None = None, limit: int = 30
    ) -> list[ArtifactPayload]:
        """Fetch real GitLab project issues."""
        artifacts: list[ArtifactPayload] = []
        encoded_path = _get_encoded_path(owner, repo)

        async with httpx.AsyncClient(headers=_build_headers(access_token), timeout=30.0) as client:
            params = f"per_page={limit}&state=all&order_by=created_at&sort=desc"
            url = f"{_GITLAB_API_BASE}/projects/{encoded_path}/issues?{params}"
            r = await client.get(url)
            r.raise_for_status()
            issues = r.json()

        for issue in issues:
            if not isinstance(issue, dict):
                continue
            body = _string(issue.get("description"))
            if not _is_usable_body(body):
                continue
            artifacts.append(
                _artifact(
                    source_type=SourceType.ISSUES,
                    external_id=str(issue["iid"]),
                    url=_string(issue.get("web_url")),
                    title=_string(issue.get("title")),
                    body=body,
                    author=_nested_string(issue, "author", "username"),
                    created_at=_string(issue.get("created_at")) or None,
                    updated_at=_string(issue.get("updated_at")) or None,
                    provider_metadata={
                        "state": _string(issue.get("state")),
                        "labels": issue.get("labels", []),
                        "issue_type": _string(issue.get("issue_type")),
                    },
                    raw=issue,
                )
            )

        _logger.info("fetched_issues", owner=owner, repo=repo, count=len(artifacts))
        return artifacts

    async def fetch_wiki(
        self, owner: str, repo: str, access_token: str | None = None, limit: int = 50
    ) -> list[ArtifactPayload]:
        """Fetch GitLab project wiki pages with content."""
        artifacts: list[ArtifactPayload] = []
        encoded_path = _get_encoded_path(owner, repo)

        async with httpx.AsyncClient(headers=_build_headers(access_token), timeout=30.0) as client:
            url = f"{_GITLAB_API_BASE}/projects/{encoded_path}/wikis?with_content=1&per_page={limit}"
            r = await client.get(url)
            r.raise_for_status()
            pages = r.json()

        for page in pages:
            if not isinstance(page, dict):
                continue
            slug = _string(page.get("slug"))
            title = _string(page.get("title")) or slug
            body = _string(page.get("content"))
            if not _is_usable_body(body):
                continue
            web_url = f"https://gitlab.com/{owner}/{repo}/-/wikis/{urllib.parse.quote(slug, safe='')}" if slug else ""
            artifacts.append(
                _artifact(
                    source_type=SourceType.WIKI,
                    external_id=slug or title,
                    url=web_url,
                    title=title,
                    body=body,
                    author="",
                    created_at=None,
                    updated_at=None,
                    provider_metadata={
                        "slug": slug,
                        "format": _string(page.get("format")),
                        "encoding": _string(page.get("encoding")),
                        "provider_backed_wiki": True,
                    },
                    raw=page,
                )
            )

        _logger.info("fetched_wiki_pages", owner=owner, repo=repo, count=len(artifacts))
        return artifacts

    async def fetch_pipelines(
        self, owner: str, repo: str, access_token: str | None = None, limit: int = 20
    ) -> list[ArtifactPayload]:
        """Fetch GitLab pipelines and job metadata."""
        artifacts: list[ArtifactPayload] = []
        encoded_path = _get_encoded_path(owner, repo)

        async with httpx.AsyncClient(headers=_build_headers(access_token), timeout=30.0) as client:
            pipelines_url = (
                f"{_GITLAB_API_BASE}/projects/{encoded_path}/pipelines?per_page={limit}&order_by=updated_at&sort=desc"
            )
            pipelines_resp = await client.get(pipelines_url)
            pipelines_resp.raise_for_status()
            pipelines = pipelines_resp.json()

            for pipeline in pipelines:
                if not isinstance(pipeline, dict) or len(artifacts) >= limit:
                    continue
                pipeline_id = pipeline.get("id")
                if not isinstance(pipeline_id, int):
                    continue
                jobs_url = f"{_GITLAB_API_BASE}/projects/{encoded_path}/pipelines/{pipeline_id}/jobs?per_page=100"
                jobs_resp = await client.get(jobs_url)
                jobs_resp.raise_for_status()
                jobs = jobs_resp.json()
                safe_jobs = jobs if isinstance(jobs, list) else []
                job_lines = [
                    f"{_string(job.get('name'))}: {_string(job.get('status'))}/{_string(job.get('stage'))}"
                    for job in safe_jobs
                    if isinstance(job, dict)
                ]
                body = "\n".join(
                    [
                        f"Pipeline: {pipeline_id}",
                        f"Ref: {_string(pipeline.get('ref'))}",
                        f"Status: {_string(pipeline.get('status'))}",
                        f"Source: {_string(pipeline.get('source'))}",
                        "Jobs:",
                        *job_lines,
                    ]
                )
                artifacts.append(
                    _artifact(
                        source_type=SourceType.PIPELINES,
                        external_id=str(pipeline_id),
                        url=_string(pipeline.get("web_url")),
                        title=f"Pipeline {pipeline_id} {_string(pipeline.get('status'))}".strip(),
                        body=body,
                        author=_nested_string(pipeline, "user", "username"),
                        created_at=_string(pipeline.get("created_at")) or None,
                        updated_at=_string(pipeline.get("updated_at")) or None,
                        provider_metadata={
                            "status": _string(pipeline.get("status")),
                            "source": _string(pipeline.get("source")),
                            "ref": _string(pipeline.get("ref")),
                            "job_count": len(safe_jobs),
                        },
                        raw={"pipeline": pipeline, "jobs": safe_jobs},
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
        encoded_path = _get_encoded_path(owner, repo)

        async with httpx.AsyncClient(headers=_build_headers(access_token), timeout=30.0) as client:
            project_url = f"{_GITLAB_API_BASE}/projects/{encoded_path}"
            project_resp = await client.get(project_url)
            project_resp.raise_for_status()
            project = project_resp.json()
            default_branch = _string(project.get("default_branch")) if isinstance(project, dict) else ""
            if not default_branch:
                return []

            tree_url = (
                f"{_GITLAB_API_BASE}/projects/{encoded_path}/repository/tree"
                f"?recursive=true&per_page=100&ref={urllib.parse.quote(default_branch, safe='')}"
            )
            tree_resp = await client.get(tree_url)
            tree_resp.raise_for_status()
            tree = tree_resp.json()
            paths = _eligible_tree_paths(tree if isinstance(tree, list) else [], limit=limit, docs_only=docs_only)

            for path in paths:
                encoded_file_path = urllib.parse.quote(path, safe="")
                raw_url = (
                    f"{_GITLAB_API_BASE}/projects/{encoded_path}/repository/files/{encoded_file_path}/raw"
                    f"?ref={urllib.parse.quote(default_branch, safe='')}"
                )
                raw_resp = await client.get(raw_url)
                raw_resp.raise_for_status()
                text = _decode_raw_text(raw_resp.content)
                if text is None:
                    continue
                body_bytes = len(text.encode("utf-8"))
                if total_bytes + body_bytes > _MAX_CODE_TOTAL_BYTES:
                    break
                total_bytes += body_bytes

                encoded_branch = urllib.parse.quote(default_branch, safe="")
                web_url = f"https://gitlab.com/{owner}/{repo}/-/blob/{encoded_branch}/{path}"
                artifacts.append(
                    _artifact(
                        source_type=source_type,
                        external_id=f"{default_branch}:{path}",
                        url=web_url,
                        title=path,
                        body=text,
                        author="",
                        created_at=None,
                        updated_at=None,
                        provider_metadata={
                            "path": path,
                            "default_branch": default_branch,
                            "bytes": body_bytes,
                            "provider_backed_wiki": source_type == SourceType.WIKI,
                            "artifact_kind": "repository_file",
                        },
                        raw={"path": path, "ref": default_branch},
                    )
                )

        _logger.info("fetched_repository_files", owner=owner, repo=repo, source_type=source_type, count=len(artifacts))
        return artifacts
