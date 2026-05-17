# ABOUTME: Repository-related API endpoints: probe, artifact counts, and overview dashboard.
# ABOUTME: Probe validates URL accessibility; counts returns per-source-type artifact estimates; overview aggregates stats.

from __future__ import annotations

import uuid

from fastapi import APIRouter, HTTPException, Query, Response
from pydantic import BaseModel
from sqlalchemy import select

from app.api.deps import BrowserSessionDep, DbSession
from app.config import get_settings
from app.db.models.browser_session import BrowserSession
from app.db.models.repository import Repository
from app.schemas.dashboard import OverviewStatsRead, PaginatedMemoryResponse, TimelineEntryRead
from app.schemas.repository import ProbeResult, RepositoryRead
from app.schemas.scan import ArtifactCountsRead
from app.services.dashboard_service import get_overview_stats, get_timeline_entries, list_repo_memories
from app.services.repo_service import get_vcs_adapter, list_session_repositories, probe_repo

router = APIRouter(prefix="/repos", tags=["repos"])


class ProbeRequest(BaseModel):
    url: str


def _set_session_cookie(response: Response, session_id: uuid.UUID) -> None:
    """Set the parity_session cookie on the response."""
    settings = get_settings()
    response.set_cookie(
        key="parity_session",
        value=str(session_id),
        httponly=True,
        samesite="lax",
        secure=settings.environment != "local",
        max_age=60 * 60 * 24 * 30,  # 30 days
        path="/",
    )


@router.get(
    "/",
    response_model=list[RepositoryRead],
    operation_id="listSessionRepositories",
)
async def list_session_repositories_endpoint(
    db: DbSession,
    browser_session: BrowserSessionDep,
) -> list[RepositoryRead]:
    """Return recently scanned repositories for the current browser session (D-04)."""
    repos = await list_session_repositories(db, browser_session.id)
    return [RepositoryRead.model_validate(repo) for repo in repos]


@router.post(
    "/probe",
    response_model=ProbeResult,
    operation_id="probeRepository",
)
async def probe_repository_endpoint(
    body: ProbeRequest,
    db: DbSession,
    browser_session: BrowserSessionDep,
    response: Response,
) -> ProbeResult:
    """Probe a repository URL to check accessibility and extract metadata."""
    _set_session_cookie(response, browser_session.id)
    try:
        result = await probe_repo(db, browser_session, body.url)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return result


@router.get(
    "/{repository_id}/counts",
    response_model=list[ArtifactCountsRead],
    operation_id="getArtifactCounts",
)
async def get_artifact_counts_endpoint(
    repository_id: uuid.UUID,
    db: DbSession,
    browser_session: BrowserSessionDep,
) -> list[ArtifactCountsRead]:
    """Return estimated artifact counts per source type for a repository (D-11)."""
    result = await db.execute(select(Repository).where(Repository.id == repository_id))
    repo = result.scalar_one_or_none()

    if repo is None or repo.session_id != browser_session.id:
        raise HTTPException(status_code=404, detail="Repository not found.")

    access_token = (
        browser_session.github_access_token if repo.provider == "github" else browser_session.gitlab_access_token
    )
    adapter = get_vcs_adapter(repo.provider, access_token)
    counts = await adapter.get_artifact_counts(repo.owner, repo.name, access_token)

    return [ArtifactCountsRead(source_type=st.value, count=count) for st, count in counts.items()]


async def _get_owned_repo(
    db: DbSession,
    repository_id: uuid.UUID,
    browser_session: BrowserSession,
) -> Repository:
    """Fetch a repository that belongs to the current session, or raise 404."""
    result = await db.execute(select(Repository).where(Repository.id == repository_id))
    repo = result.scalar_one_or_none()

    if repo is None or repo.session_id != browser_session.id:
        raise HTTPException(status_code=404, detail="Repository not found.")

    return repo


@router.get(
    "/{repository_id}/overview",
    response_model=OverviewStatsRead,
    operation_id="getRepoOverview",
)
async def get_repo_overview_endpoint(
    repository_id: uuid.UUID,
    db: DbSession,
    browser_session: BrowserSessionDep,
) -> OverviewStatsRead:
    """Return aggregated overview statistics for a repository dashboard."""
    await _get_owned_repo(db, repository_id, browser_session)
    return await get_overview_stats(db, repository_id)


@router.get(
    "/{repository_id}/timeline",
    response_model=list[TimelineEntryRead],
    operation_id="getRepoTimeline",
)
async def get_repo_timeline_endpoint(
    repository_id: uuid.UUID,
    db: DbSession,
    browser_session: BrowserSessionDep,
) -> list[TimelineEntryRead]:
    """Return decision and rejected-approach entries for the timeline view."""
    await _get_owned_repo(db, repository_id, browser_session)
    return await get_timeline_entries(db, repository_id)


@router.get(
    "/{repository_id}/memories",
    response_model=PaginatedMemoryResponse,
    operation_id="listRepoMemories",
)
async def list_repo_memories_endpoint(
    repository_id: uuid.UUID,
    db: DbSession,
    browser_session: BrowserSessionDep,
    memory_type: str | None = None,
    status: str | None = None,
    confidence_level: str | None = None,
    source_type: str | None = None,
    scope: str | None = None,
    search: str | None = None,
    scan_id: uuid.UUID | None = None,
    date_from: str | None = None,
    date_to: str | None = None,
    cursor: str | None = None,
    limit: int = Query(default=20, ge=1, le=100),
) -> PaginatedMemoryResponse:
    """List memories for a repository with cursor pagination and multi-facet filtering."""
    await _get_owned_repo(db, repository_id, browser_session)
    return await list_repo_memories(
        db,
        repository_id,
        memory_type=memory_type,
        status=status,
        confidence_level=confidence_level,
        source_type=source_type,
        scope=scope,
        search=search,
        scan_id=scan_id,
        date_from=date_from,
        date_to=date_to,
        cursor=cursor,
        limit=limit,
    )
