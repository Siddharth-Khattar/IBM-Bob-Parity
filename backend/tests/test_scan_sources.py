# ABOUTME: Tests source capability validation, durable source attempts, and scan snapshots.
# ABOUTME: Keeps advertised onboarding source support aligned with backend fetch behavior.

from __future__ import annotations

import asyncio
from typing import cast
from unittest.mock import AsyncMock

import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.db import session as db_session
from app.db.models.browser_session import BrowserSession
from app.db.models.repository import Repository
from app.db.models.scan import Scan, ScanStatus
from app.db.models.scan_event import ScanEvent
from app.db.models.scan_source_attempt import ScanSourceAttempt, ScanSourceAttemptStatus
from app.services import scan_service
from app.vcs.adapter import ArtifactPayload, SourceType


class _FakeAdapter:
    async def get_artifact_counts(
        self, owner: str, repo: str, access_token: str | None = None
    ) -> dict[SourceType, int]:
        return {SourceType.PULL_REQUESTS: 0, SourceType.COMMITS: 3}

    async def fetch_pull_requests(
        self, owner: str, repo: str, access_token: str | None = None, limit: int = 20
    ) -> list[ArtifactPayload]:
        return []

    async def fetch_code(
        self, owner: str, repo: str, access_token: str | None = None, limit: int = 20
    ) -> list[ArtifactPayload]:
        return []

    async def fetch_reviews(
        self, owner: str, repo: str, access_token: str | None = None, limit: int = 20
    ) -> list[ArtifactPayload]:
        return []

    async def fetch_commits(
        self, owner: str, repo: str, access_token: str | None = None, limit: int = 30
    ) -> list[ArtifactPayload]:
        content: dict[str, object] = {"sha": "abc123", "message": "Add source attempts"}
        return [
            ArtifactPayload(
                provider="github",
                source_type=SourceType.COMMITS,
                external_id="abc123",
                url="https://github.com/acme/demo/commit/abc123",
                content=content,
                content_hash="hash",
            )
        ]

    async def fetch_issues(
        self, owner: str, repo: str, access_token: str | None = None, limit: int = 30
    ) -> list[ArtifactPayload]:
        return []

    async def fetch_wiki(
        self, owner: str, repo: str, access_token: str | None = None, limit: int = 50
    ) -> list[ArtifactPayload]:
        return []

    async def fetch_pipelines(
        self, owner: str, repo: str, access_token: str | None = None, limit: int = 20
    ) -> list[ArtifactPayload]:
        return []


def _session_maker() -> async_sessionmaker[AsyncSession]:
    if db_session._session_factory is None:
        raise AssertionError("Database session factory is not initialised.")
    return cast(async_sessionmaker[AsyncSession], db_session._session_factory)


@pytest.mark.anyio
async def test_source_capabilities_advertise_only_implemented_defaults(client: AsyncClient) -> None:
    response = await client.get("/api/v1/scans/source-capabilities?provider=github")

    assert response.status_code == 200
    body = response.json()
    sources = {source["id"]: source for source in body["sources"]}

    assert list(sources) == ["code", "pull_requests", "reviews", "issues", "commits", "wiki", "pipelines"]
    assert sources["pull_requests"]["supported"] is True
    assert sources["pull_requests"]["default_selected"] is True
    assert sources["commits"]["supported"] is True
    assert sources["commits"]["default_selected"] is True
    assert sources["code"]["supported"] is True
    assert sources["code"]["default_selected"] is False
    assert sources["reviews"]["supported"] is True
    assert sources["issues"]["supported"] is True
    assert sources["wiki"]["supported"] is True
    assert sources["pipelines"]["supported"] is True


@pytest.mark.anyio
async def test_create_scan_rejects_unknown_source_types(client: AsyncClient) -> None:
    response = await client.post(
        "/api/v1/scans",
        json={
            "repository_url": "https://github.com/acme/demo",
            "source_types": ["code", "pull_requests", "unknown"],
            "depth_preset": "quick",
        },
    )

    assert response.status_code == 422
    detail = response.json()["detail"]
    assert detail["invalid_source_types"] == ["unknown"]
    assert detail["unsupported_source_types"] == []


@pytest.mark.anyio
async def test_run_scan_persists_empty_and_complete_source_attempts(
    client: AsyncClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    session_maker = _session_maker()
    async with session_maker() as db:
        browser_session = BrowserSession()
        db.add(browser_session)
        await db.flush()
        repository = Repository(
            session_id=browser_session.id,
            provider="github",
            owner="acme",
            name="demo",
            url="https://github.com/acme/demo",
            is_private=False,
        )
        db.add(repository)
        await db.flush()
        scan = await scan_service.create_scan(
            db,
            repository.id,
            [SourceType.PULL_REQUESTS.value, SourceType.COMMITS.value],
            "quick",
        )
        await db.commit()
        scan_id = scan.id
        repository_id = repository.id

    monkeypatch.setattr(scan_service, "get_vcs_adapter", lambda provider, token: _FakeAdapter())
    monkeypatch.setattr("app.services.extraction_service.run_extraction", AsyncMock())

    queue: asyncio.Queue[object] = asyncio.Queue()
    await scan_service.run_scan(
        scan_id=str(scan_id),
        repository_id=str(repository_id),
        source_types=[SourceType.PULL_REQUESTS.value, SourceType.COMMITS.value],
        depth_preset="quick",
        access_token=None,
        queue=queue,
    )

    async with session_maker() as db:
        persisted_scan = await db.get(Scan, scan_id)
        result = await db.execute(select(ScanSourceAttempt).where(ScanSourceAttempt.scan_id == scan_id))
        attempts = {attempt.source_type: attempt for attempt in result.scalars().all()}

    assert persisted_scan is not None
    assert persisted_scan.status == ScanStatus.COMPLETED
    assert persisted_scan.artifact_count == 1
    assert attempts[SourceType.PULL_REQUESTS.value].status == ScanSourceAttemptStatus.EMPTY.value
    assert attempts[SourceType.PULL_REQUESTS.value].artifacts_fetched == 0
    assert attempts[SourceType.COMMITS.value].status == ScanSourceAttemptStatus.COMPLETE.value
    assert attempts[SourceType.COMMITS.value].artifacts_fetched == 1


@pytest.mark.anyio
async def test_scan_snapshot_includes_repository_attempts_extraction_status_and_latest_error(
    client: AsyncClient,
) -> None:
    session_maker = _session_maker()
    async with session_maker() as db:
        browser_session = BrowserSession()
        db.add(browser_session)
        await db.flush()
        repository = Repository(
            session_id=browser_session.id,
            provider="github",
            owner="acme",
            name="demo",
            url="https://github.com/acme/demo",
            is_private=False,
        )
        db.add(repository)
        await db.flush()
        scan = await scan_service.create_scan(db, repository.id, [SourceType.COMMITS.value], "quick")
        scan.status = ScanStatus.PARTIAL
        attempt = (
            await db.execute(
                select(ScanSourceAttempt).where(
                    ScanSourceAttempt.scan_id == scan.id,
                    ScanSourceAttempt.source_type == SourceType.COMMITS.value,
                )
            )
        ).scalar_one()
        attempt.status = ScanSourceAttemptStatus.FAILED.value
        attempt.artifacts_expected = 3
        attempt.artifacts_fetched = 1
        attempt.latest_error = "API rate limit"
        db.add(
            ScanEvent(
                scan_id=scan.id,
                event_type="extraction_failed",
                payload={"error_message": "Extraction disabled"},
            )
        )
        await db.commit()
        scan_id = scan.id
        repository_id = repository.id
        session_id = browser_session.id

    client.cookies.set("parity_session", str(session_id))
    response = await client.get(f"/api/v1/scans/{scan_id}")

    assert response.status_code == 200
    body = response.json()
    assert body["repository_id"] == str(repository_id)
    assert body["extraction_status"] == "failed"
    assert body["latest_error"] == "API rate limit"
    assert body["source_attempts"] == [
        {
            "source_type": "commits",
            "status": "failed",
            "artifacts_expected": 3,
            "artifacts_fetched": 1,
            "latest_error": "API rate limit",
            "started_at": None,
            "completed_at": None,
        }
    ]
