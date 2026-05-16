# ABOUTME: Scan orchestration service managing scan lifecycle and artifact ingestion.
# ABOUTME: Creates durable Scan rows and persists SourceArtifact rows via flush-only semantics.

from __future__ import annotations

import uuid
from datetime import UTC, datetime

from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.repository import Repository
from app.db.models.scan import Scan, ScanStatus
from app.db.models.source_artifact import SourceArtifact
from app.logging import get_logger
from app.services.repo_service import get_vcs_adapter
from app.vcs.adapter import SourceType

_logger = get_logger("app.services.scan_service")


async def create_scan(
    db: AsyncSession,
    repository_id: uuid.UUID,
    source_types: list[str],
) -> Scan:
    """Persist a new Scan row with PENDING status. Returns the flushed Scan instance."""
    scan = Scan(
        repository_id=repository_id,
        source_types=source_types,
        status=ScanStatus.PENDING,
    )
    db.add(scan)
    await db.flush()
    _logger.info("scan_created", scan_id=str(scan.id), repository_id=str(repository_id))
    return scan


async def ingest_artifacts(
    db: AsyncSession,
    scan: Scan,
    repository: Repository,
    source_types: list[str],
    access_token: str | None,
) -> int:
    """Fetch artifacts from VCS for each requested source type and persist them.

    Updates the Scan row with final artifact_count, status, and completed_at.
    Returns total artifact count. Never calls db.commit().
    """
    adapter = get_vcs_adapter(repository.provider, access_token)
    total_count = 0

    fetch_map: dict[str, object] = {
        SourceType.PULL_REQUESTS: adapter.fetch_pull_requests,
        SourceType.COMMITS: adapter.fetch_commits,
        SourceType.ISSUES: adapter.fetch_issues,
        SourceType.WIKI: adapter.fetch_wiki,
        SourceType.PIPELINES: adapter.fetch_pipelines,
    }

    for source_type in source_types:
        fetcher = fetch_map.get(source_type)
        if fetcher is None:
            # CODE type and unknown types are skipped in artifact fetching
            _logger.debug("skipping_source_type", source_type=source_type)
            continue

        try:
            payloads = await fetcher(repository.owner, repository.name, access_token)  # type: ignore[operator]
        except Exception:
            _logger.exception("fetch_failed", source_type=source_type, repo=f"{repository.owner}/{repository.name}")
            continue

        for payload in payloads:
            artifact = SourceArtifact(
                scan_id=scan.id,
                repository_id=repository.id,
                provider=payload.provider,
                source_type=payload.source_type,
                external_id=payload.external_id,
                url=payload.url,
                content_hash=payload.content_hash,
                payload=payload.content,
            )
            db.add(artifact)

        await db.flush()
        total_count += len(payloads)
        _logger.info(
            "ingested_source_type",
            source_type=source_type,
            count=len(payloads),
            scan_id=str(scan.id),
        )

    scan.artifact_count = total_count
    scan.status = ScanStatus.COMPLETED
    scan.completed_at = datetime.now(UTC)
    db.add(scan)
    await db.flush()

    _logger.info("scan_completed", scan_id=str(scan.id), total_artifacts=total_count)
    return total_count
