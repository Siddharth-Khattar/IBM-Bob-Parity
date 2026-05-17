# ABOUTME: Adapter ingestion tests covering provider REST endpoint usage and normalized payloads.
# ABOUTME: Uses recording AsyncClient doubles instead of live network calls.

from __future__ import annotations

import base64
from collections.abc import Callable
from types import SimpleNamespace
from typing import cast
from unittest.mock import patch

import httpx
import pytest

from app.db.models.source_artifact import SourceArtifact
from app.extraction.chunker import serialize_artifact
from app.vcs.adapter import ArtifactPayload, SourceType
from app.vcs.github import GitHubAdapter
from app.vcs.gitlab import GitLabAdapter


class FakeResponse:
    def __init__(
        self,
        *,
        json_data: object | None = None,
        content: bytes | None = None,
        status_code: int = 200,
        headers: dict[str, str] | None = None,
    ) -> None:
        self._json_data = json_data
        self.content = content or b""
        self.status_code = status_code
        self.headers = headers or {}

    def json(self) -> object:
        return self._json_data

    def raise_for_status(self) -> None:
        if self.status_code >= 400:
            request = httpx.Request("GET", "https://example.invalid")
            response = httpx.Response(self.status_code, request=request)
            raise httpx.HTTPStatusError("request failed", request=request, response=response)


class RecordingAsyncClient:
    def __init__(self, routes: dict[str, FakeResponse]) -> None:
        self.routes = routes
        self.calls: list[str] = []

    async def __aenter__(self) -> RecordingAsyncClient:
        return self

    async def __aexit__(self, *_args: object) -> None:
        return None

    async def get(self, url: str) -> FakeResponse:
        self.calls.append(url)
        try:
            return self.routes[url]
        except KeyError as exc:
            raise AssertionError(f"Unexpected URL: {url}") from exc


def _content_response(text: str) -> FakeResponse:
    encoded = base64.b64encode(text.encode("utf-8")).decode("ascii")
    return FakeResponse(
        json_data={"encoding": "base64", "content": encoded, "html_url": "https://github.com/acme/demo/blob/main/file"}
    )


def _assert_normalized_payload(payload: ArtifactPayload, expected_body: str) -> None:
    assert payload.content["title"]
    assert expected_body in str(payload.content["body"])
    assert payload.content["source_type"] == payload.source_type.value
    assert payload.content["source_url"] == payload.url
    assert isinstance(payload.content["provider_metadata"], dict)
    assert payload.content["raw"]


@pytest.mark.anyio
async def test_github_fetchers_call_real_endpoints_and_emit_normalized_body() -> None:
    routes = {
        "https://api.github.com/repos/acme/demo": FakeResponse(json_data={"private": False, "default_branch": "main"}),
        "https://api.github.com/repos/acme/demo/git/trees/main?recursive=1": FakeResponse(
            json_data={
                "tree": [
                    {"type": "blob", "path": "src/app.py", "size": 15},
                    {"type": "blob", "path": "README.md", "size": 16},
                ]
            }
        ),
        "https://api.github.com/repos/acme/demo/contents/src/app.py?ref=main": _content_response("def main(): pass"),
        "https://api.github.com/repos/acme/demo/contents/README.md?ref=main": _content_response("Project docs body"),
        "https://api.github.com/repos/acme/demo/pulls?per_page=2&state=all&sort=created&direction=desc": FakeResponse(
            json_data=[
                {
                    "number": 7,
                    "html_url": "https://github.com/acme/demo/pull/7",
                    "title": "Add scan sources",
                    "body": "Pull request body",
                    "user": {"login": "dev"},
                    "state": "open",
                    "created_at": "2026-01-01T00:00:00Z",
                    "updated_at": "2026-01-02T00:00:00Z",
                    "additions": 20,
                    "deletions": 5,
                    "review_comments": 1,
                }
            ]
        ),
        "https://api.github.com/repos/acme/demo/pulls?per_page=2&state=all&sort=updated&direction=desc": FakeResponse(
            json_data=[{"number": 7, "html_url": "https://github.com/acme/demo/pull/7"}]
        ),
        "https://api.github.com/repos/acme/demo/pulls/7/reviews?per_page=100": FakeResponse(
            json_data=[
                {
                    "id": 9,
                    "html_url": "https://github.com/acme/demo/pull/7#pullrequestreview-9",
                    "body": "Review summary body",
                    "state": "APPROVED",
                    "user": {"login": "reviewer"},
                    "submitted_at": "2026-01-03T00:00:00Z",
                    "updated_at": "2026-01-03T01:00:00Z",
                }
            ]
        ),
        "https://api.github.com/repos/acme/demo/pulls/7/reviews/9/comments?per_page=100": FakeResponse(
            json_data=[
                {
                    "body": "Review comment body",
                    "user": {"login": "reviewer"},
                    "created_at": "2026-01-03T00:30:00Z",
                    "updated_at": "2026-01-03T00:30:00Z",
                    "html_url": "https://github.com/acme/demo/pull/7#discussion_r1",
                    "path": "src/app.py",
                }
            ]
        ),
        "https://api.github.com/repos/acme/demo/issues?per_page=2&state=all&sort=created&direction=desc": FakeResponse(
            json_data=[
                {
                    "number": 8,
                    "html_url": "https://github.com/acme/demo/issues/8",
                    "title": "Real issue",
                    "body": "Issue body",
                    "user": {"login": "reporter"},
                    "state": "open",
                    "created_at": "2026-01-04T00:00:00Z",
                    "updated_at": "2026-01-04T01:00:00Z",
                },
                {"number": 7, "pull_request": {}, "title": "PR issue row"},
            ]
        ),
        "https://api.github.com/repos/acme/demo/commits?per_page=2": FakeResponse(
            json_data=[
                {
                    "sha": "abc123",
                    "html_url": "https://github.com/acme/demo/commit/abc123",
                    "commit": {
                        "message": "Commit body",
                        "author": {"name": "Dev", "date": "2026-01-05T00:00:00Z"},
                    },
                }
            ]
        ),
        "https://api.github.com/repos/acme/demo/actions/runs?per_page=2": FakeResponse(
            json_data={
                "workflow_runs": [
                    {
                        "id": 55,
                        "html_url": "https://github.com/acme/demo/actions/runs/55",
                        "display_title": "CI run",
                        "name": "CI",
                        "event": "push",
                        "status": "completed",
                        "conclusion": "success",
                        "actor": {"login": "dev"},
                        "created_at": "2026-01-06T00:00:00Z",
                        "updated_at": "2026-01-06T01:00:00Z",
                    }
                ]
            }
        ),
        "https://api.github.com/repos/acme/demo/actions/runs/55/jobs?per_page=100": FakeResponse(
            json_data={"jobs": [{"name": "test", "status": "completed", "conclusion": "success"}]}
        ),
    }
    client = RecordingAsyncClient(routes)
    adapter = GitHubAdapter()

    with patch("app.vcs.github.httpx.AsyncClient", _client_factory(client)):
        code = await adapter.fetch_code("acme", "demo", limit=1)
        pull_requests = await adapter.fetch_pull_requests("acme", "demo", limit=2)
        reviews = await adapter.fetch_reviews("acme", "demo", limit=2)
        issues = await adapter.fetch_issues("acme", "demo", limit=2)
        commits = await adapter.fetch_commits("acme", "demo", limit=2)
        wiki = await adapter.fetch_wiki("acme", "demo", limit=1)
        pipelines = await adapter.fetch_pipelines("acme", "demo", limit=2)

    _assert_normalized_payload(code[0], "def main")
    _assert_normalized_payload(pull_requests[0], "Pull request body")
    _assert_normalized_payload(reviews[0], "Review comment body")
    _assert_normalized_payload(issues[0], "Issue body")
    _assert_normalized_payload(commits[0], "Commit body")
    _assert_normalized_payload(wiki[0], "Project docs body")
    _assert_normalized_payload(pipelines[0], "Jobs:")
    assert len(issues) == 1
    assert all("/repos/acme/demo" in call for call in client.calls)
    assert any("/issues?" in call for call in client.calls)
    assert any("/reviews?" in call for call in client.calls)
    assert any("/actions/runs" in call for call in client.calls)


@pytest.mark.anyio
async def test_gitlab_fetchers_call_real_endpoints_and_emit_normalized_body() -> None:
    routes = {
        "https://gitlab.com/api/v4/projects/acme%2Fdemo": FakeResponse(
            json_data={"visibility": "public", "default_branch": "main"}
        ),
        "https://gitlab.com/api/v4/projects/acme%2Fdemo/repository/tree?recursive=true&per_page=100&ref=main": FakeResponse(
            json_data=[{"type": "blob", "path": "src/app.py"}, {"type": "blob", "path": "README.md"}]
        ),
        "https://gitlab.com/api/v4/projects/acme%2Fdemo/repository/files/src%2Fapp.py/raw?ref=main": FakeResponse(
            content=b"def main(): pass"
        ),
        "https://gitlab.com/api/v4/projects/acme%2Fdemo/repository/files/README.md/raw?ref=main": FakeResponse(
            content=b"Project docs body"
        ),
        "https://gitlab.com/api/v4/projects/acme%2Fdemo/merge_requests?per_page=2&state=all&order_by=created_at&sort=desc": FakeResponse(
            json_data=[
                {
                    "iid": 7,
                    "web_url": "https://gitlab.com/acme/demo/-/merge_requests/7",
                    "title": "Add scan sources",
                    "description": "Merge request body",
                    "author": {"username": "dev"},
                    "state": "opened",
                    "created_at": "2026-01-01T00:00:00Z",
                    "updated_at": "2026-01-02T00:00:00Z",
                    "changes_count": "20",
                    "user_notes_count": 1,
                }
            ]
        ),
        "https://gitlab.com/api/v4/projects/acme%2Fdemo/merge_requests?per_page=2&state=all&order_by=updated_at&sort=desc": FakeResponse(
            json_data=[{"iid": 7, "web_url": "https://gitlab.com/acme/demo/-/merge_requests/7"}]
        ),
        "https://gitlab.com/api/v4/projects/acme%2Fdemo/merge_requests/7/discussions?per_page=100": FakeResponse(
            json_data=[
                {
                    "id": "disc1",
                    "individual_note": False,
                    "notes": [
                        {
                            "body": "Discussion body",
                            "author": {"username": "reviewer"},
                            "created_at": "2026-01-03T00:00:00Z",
                            "updated_at": "2026-01-03T01:00:00Z",
                            "url": "https://gitlab.com/acme/demo/-/merge_requests/7#note_1",
                            "system": False,
                        }
                    ],
                }
            ]
        ),
        "https://gitlab.com/api/v4/projects/acme%2Fdemo/issues?per_page=2&state=all&order_by=created_at&sort=desc": FakeResponse(
            json_data=[
                {
                    "iid": 8,
                    "web_url": "https://gitlab.com/acme/demo/-/issues/8",
                    "title": "Real issue",
                    "description": "Issue body",
                    "author": {"username": "reporter"},
                    "state": "opened",
                    "created_at": "2026-01-04T00:00:00Z",
                    "updated_at": "2026-01-04T01:00:00Z",
                }
            ]
        ),
        "https://gitlab.com/api/v4/projects/acme%2Fdemo/repository/commits?per_page=2": FakeResponse(
            json_data=[
                {
                    "id": "abc123",
                    "short_id": "abc123",
                    "title": "Commit body",
                    "message": "Commit body",
                    "author_name": "Dev",
                    "committed_date": "2026-01-05T00:00:00Z",
                    "web_url": "https://gitlab.com/acme/demo/-/commit/abc123",
                }
            ]
        ),
        "https://gitlab.com/api/v4/projects/acme%2Fdemo/wikis?with_content=1&per_page=2": FakeResponse(
            json_data=[
                {"slug": "home", "title": "Home", "content": "Wiki body", "format": "markdown", "encoding": "UTF-8"}
            ]
        ),
        "https://gitlab.com/api/v4/projects/acme%2Fdemo/pipelines?per_page=2&order_by=updated_at&sort=desc": FakeResponse(
            json_data=[
                {
                    "id": 55,
                    "web_url": "https://gitlab.com/acme/demo/-/pipelines/55",
                    "status": "success",
                    "source": "push",
                    "ref": "main",
                    "user": {"username": "dev"},
                    "created_at": "2026-01-06T00:00:00Z",
                    "updated_at": "2026-01-06T01:00:00Z",
                }
            ]
        ),
        "https://gitlab.com/api/v4/projects/acme%2Fdemo/pipelines/55/jobs?per_page=100": FakeResponse(
            json_data=[{"name": "test", "status": "success", "stage": "test"}]
        ),
    }
    client = RecordingAsyncClient(routes)
    adapter = GitLabAdapter()

    with patch("app.vcs.gitlab.httpx.AsyncClient", _client_factory(client)):
        code = await adapter.fetch_code("acme", "demo", limit=1)
        pull_requests = await adapter.fetch_pull_requests("acme", "demo", limit=2)
        reviews = await adapter.fetch_reviews("acme", "demo", limit=2)
        issues = await adapter.fetch_issues("acme", "demo", limit=2)
        commits = await adapter.fetch_commits("acme", "demo", limit=2)
        wiki = await adapter.fetch_wiki("acme", "demo", limit=2)
        pipelines = await adapter.fetch_pipelines("acme", "demo", limit=2)

    _assert_normalized_payload(code[0], "def main")
    _assert_normalized_payload(pull_requests[0], "Merge request body")
    _assert_normalized_payload(reviews[0], "Discussion body")
    _assert_normalized_payload(issues[0], "Issue body")
    _assert_normalized_payload(commits[0], "Commit body")
    _assert_normalized_payload(wiki[0], "Wiki body")
    _assert_normalized_payload(pipelines[0], "Jobs:")
    assert any("/issues?" in call for call in client.calls)
    assert any("/discussions?" in call for call in client.calls)
    assert any("/pipelines/55/jobs" in call for call in client.calls)
    assert any("/wikis?with_content=1" in call for call in client.calls)


def test_serialize_artifact_uses_normalized_body() -> None:
    artifact = cast(
        SourceArtifact,
        SimpleNamespace(
            source_type=SourceType.ISSUES.value,
            id="artifact-id",
            external_id="8",
            url="https://example.com/issues/8",
            payload={
                "title": "Normalized issue",
                "body": "Body text used by extraction",
                "author": "reporter",
                "created_at": "2026-01-01T00:00:00Z",
                "updated_at": "2026-01-01T00:00:00Z",
                "source_url": "https://example.com/issues/8",
                "source_type": SourceType.ISSUES.value,
                "provider_metadata": {},
                "raw": {"id": 8},
            },
        ),
    )

    serialized = serialize_artifact(artifact)

    assert "Title: Normalized issue" in serialized
    assert "Body text used by extraction" in serialized


def _client_factory(client: RecordingAsyncClient) -> Callable[..., RecordingAsyncClient]:
    def factory(*_args: object, **_kwargs: object) -> RecordingAsyncClient:
        return client

    return factory
