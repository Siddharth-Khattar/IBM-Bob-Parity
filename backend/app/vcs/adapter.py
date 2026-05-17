# ABOUTME: VCSAdapter Protocol defining the contract for all VCS provider integrations.
# ABOUTME: SourceType StrEnum and ArtifactPayload dataclass live here to avoid circular imports.

from __future__ import annotations

from dataclasses import dataclass
from enum import StrEnum
from typing import Protocol


class SourceType(StrEnum):
    CODE = "code"
    PULL_REQUESTS = "pull_requests"
    REVIEWS = "reviews"
    ISSUES = "issues"
    COMMITS = "commits"
    WIKI = "wiki"
    PIPELINES = "pipelines"


@dataclass(frozen=True, slots=True)
class ArtifactPayload:
    """Intermediate representation of a fetched artifact before ORM persistence."""

    provider: str
    source_type: SourceType
    external_id: str
    url: str
    content: dict[str, object]
    content_hash: str


def build_artifact_content(
    *,
    title: str,
    body: str,
    author: str,
    created_at: str | None,
    updated_at: str | None,
    source_url: str,
    source_type: SourceType,
    provider_metadata: dict[str, object] | None,
    raw: object,
    comments: list[dict[str, object]] | None = None,
) -> dict[str, object]:
    """Create the normalized payload shape consumed by extraction agents."""
    content: dict[str, object] = {
        "title": title,
        "body": body,
        "author": author,
        "created_at": created_at,
        "updated_at": updated_at,
        "source_url": source_url,
        "source_type": source_type.value,
        "provider_metadata": provider_metadata or {},
        "raw": raw,
    }
    if comments is not None:
        content["comments"] = comments
    return content


class VCSAdapter(Protocol):
    """Structural interface for VCS provider adapters.

    Implementations need not inherit from this class; they satisfy the Protocol
    by implementing the method signatures with compatible types.
    """

    async def probe_repository(self, owner: str, repo: str, access_token: str | None = None) -> dict: ...

    async def get_artifact_counts(
        self, owner: str, repo: str, access_token: str | None = None
    ) -> dict[SourceType, int]: ...

    async def fetch_pull_requests(
        self, owner: str, repo: str, access_token: str | None = None, limit: int = 20
    ) -> list[ArtifactPayload]: ...

    async def fetch_code(
        self, owner: str, repo: str, access_token: str | None = None, limit: int = 20
    ) -> list[ArtifactPayload]: ...

    async def fetch_reviews(
        self, owner: str, repo: str, access_token: str | None = None, limit: int = 20
    ) -> list[ArtifactPayload]: ...

    async def fetch_commits(
        self, owner: str, repo: str, access_token: str | None = None, limit: int = 30
    ) -> list[ArtifactPayload]: ...

    async def fetch_issues(
        self, owner: str, repo: str, access_token: str | None = None, limit: int = 30
    ) -> list[ArtifactPayload]: ...

    async def fetch_wiki(
        self, owner: str, repo: str, access_token: str | None = None, limit: int = 50
    ) -> list[ArtifactPayload]: ...

    async def fetch_pipelines(
        self, owner: str, repo: str, access_token: str | None = None, limit: int = 20
    ) -> list[ArtifactPayload]: ...
