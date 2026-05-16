# ABOUTME: Repository-related API endpoints: probe and artifact counts.
# ABOUTME: Probe validates URL accessibility; counts returns per-source-type artifact estimates (D-11).

from __future__ import annotations

import uuid

from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel
from sqlalchemy import select

from app.api.deps import BrowserSessionDep, DbSession
from app.config import get_settings
from app.db.models.repository import Repository
from app.schemas.repository import ProbeResult, RepositoryRead
from app.schemas.scan import ArtifactCountsRead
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
