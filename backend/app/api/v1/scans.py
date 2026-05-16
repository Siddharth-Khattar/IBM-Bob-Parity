# ABOUTME: Scan API endpoint that initiates artifact ingestion for a repository.
# ABOUTME: Creates a durable Scan row, fetches artifacts via VCS adapter, returns ScanRead from ORM instance.

from __future__ import annotations

import uuid

from fastapi import APIRouter, HTTPException, Response

from app.api.deps import BrowserSessionDep, DbSession
from app.config import get_settings
from app.schemas.scan import ScanCreate, ScanRead
from app.services import repo_service, scan_service

router = APIRouter(prefix="/scans", tags=["scans"])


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


@router.post(
    "",
    response_model=ScanRead,
    operation_id="createScan",
)
async def create_scan_endpoint(
    body: ScanCreate,
    db: DbSession,
    browser_session: BrowserSessionDep,
    response: Response,
) -> ScanRead:
    """Create a scan: persist Scan row, fetch artifacts from VCS, return completed scan."""
    _set_session_cookie(response, browser_session.id)

    # Parse and resolve the repository
    try:
        parsed_url = repo_service.parse_repository_url(body.repository_url)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    repository = await repo_service.get_or_create_repository(
        db,
        session_id=browser_session.id,
        provider=parsed_url.provider,
        owner=parsed_url.owner,
        name=parsed_url.name,
        url=parsed_url.canonical_url,
    )

    # Create a durable Scan row
    scan = await scan_service.create_scan(db, repository.id, body.source_types)

    # Ingest artifacts (updates scan.artifact_count and scan.status in-place)
    if parsed_url.provider == "github":
        access_token = browser_session.github_access_token
    elif parsed_url.provider == "gitlab":
        access_token = browser_session.gitlab_access_token
    else:
        access_token = None
    await scan_service.ingest_artifacts(db, scan, repository, body.source_types, access_token)

    return ScanRead.model_validate(scan)
