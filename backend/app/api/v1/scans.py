# ABOUTME: Scan API: POST 202 (async initiate), GET SSE stream, GET snapshot, POST retry-failed.
# ABOUTME: POST and retry-failed register queue BEFORE asyncio.create_task to prevent race (RESEARCH.md Pitfall 1).

from __future__ import annotations

import asyncio
import uuid
from collections.abc import AsyncIterator
from typing import Annotated, Any

from fastapi import APIRouter, Header, HTTPException, Response
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import BrowserSessionDep, DbSession
from app.config import get_settings
from app.db.models.repository import Repository
from app.db.models.scan import Scan, ScanStatus
from app.db.models.scan_event import ScanEvent
from app.db.models.scan_source_attempt import ScanSourceAttempt, ScanSourceAttemptStatus
from app.schemas.scan import (
    ScanCreate,
    ScanRead,
    ScanSnapshotRead,
    ScanSourceAttemptRead,
    SourceCapabilitiesRead,
    SourceCapabilityRead,
)
from app.services import repo_service, scan_service
from app.services.source_capabilities import (
    SUPPORTED_PROVIDERS,
    SourceSelectionValidation,
    list_source_capabilities,
    validate_source_selection,
)

router = APIRouter(prefix="/scans", tags=["scans"])


# ─────────────────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────────────────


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


async def _get_scan_or_404(db: AsyncSession, scan_id: uuid.UUID, session_id: uuid.UUID) -> Scan:
    """Return 404 for both missing and unauthorized scans to avoid confirming existence."""
    result = await db.execute(
        select(Scan)
        .join(Scan.repository)
        .where(
            Scan.id == scan_id,
            Repository.session_id == session_id,
        )
    )
    scan = result.scalar_one_or_none()
    if scan is None:
        raise HTTPException(status_code=404, detail="Scan not found.")
    return scan


async def _replay_events(db: AsyncSession, scan_id: uuid.UUID, after_id: int) -> AsyncIterator[dict[str, Any]]:
    """Yield persisted events after after_id, ordered by id ASC (required for correct replay)."""
    result = await db.execute(
        select(ScanEvent).where(ScanEvent.scan_id == scan_id, ScanEvent.id > after_id).order_by(ScanEvent.id.asc())
    )
    for row in result.scalars():
        yield {"data": row.payload, "event": row.event_type, "id": str(row.id)}


async def _build_snapshot(db: AsyncSession, scan: Scan) -> ScanSnapshotRead:
    """Reconstruct scan state from persisted events for the reconnect snapshot endpoint."""
    result = await db.execute(select(ScanEvent).where(ScanEvent.scan_id == scan.id).order_by(ScanEvent.id.asc()))
    events = result.scalars().all()
    attempts_result = await db.execute(
        select(ScanSourceAttempt)
        .where(ScanSourceAttempt.scan_id == scan.id)
        .order_by(ScanSourceAttempt.created_at.asc(), ScanSourceAttempt.source_type.asc())
    )
    attempts = list(attempts_result.scalars().all())
    scan_source_types: list[str] = scan.source_types if isinstance(scan.source_types, list) else []
    attempts_by_type = {attempt.source_type: attempt for attempt in attempts}
    ordered_attempts = [
        attempts_by_type[source_type] for source_type in scan_source_types if source_type in attempts_by_type
    ]
    selected_source_types = set(scan_source_types)
    ordered_attempts.extend(attempt for attempt in attempts if attempt.source_type not in selected_source_types)

    source_type_states: dict[str, str] = {}
    artifact_counts: dict[str, int] = {}
    expected_counts: dict[str, int] = {}
    extraction_status: str | None = None
    latest_error: str | None = None
    last_event_id: int | None = None

    for event in events:
        last_event_id = event.id
        source_type = event.payload.get("source_type") if isinstance(event.payload, dict) else None

        if event.event_type == "source_fetching" and source_type:
            source_type_states[source_type] = "fetching"
            if isinstance(event.payload, dict):
                expected_counts[source_type] = event.payload.get("artifacts_expected", 0)
        elif event.event_type == "source_complete" and source_type:
            if isinstance(event.payload, dict):
                source_type_states[source_type] = (
                    "empty" if event.payload.get("status") == ScanSourceAttemptStatus.EMPTY.value else "done"
                )
                artifact_counts[source_type] = event.payload.get("artifacts_fetched", 0)
            else:
                source_type_states[source_type] = "done"
        elif event.event_type == "source_failed" and source_type:
            source_type_states[source_type] = "failed"
            if isinstance(event.payload, dict):
                latest_error = event.payload.get("error_message", latest_error)
        elif event.event_type == "source_unsupported" and source_type:
            source_type_states[source_type] = "unsupported"
            if isinstance(event.payload, dict):
                latest_error = event.payload.get("error_message", latest_error)
        elif event.event_type == "source_skipped" and source_type:
            source_type_states[source_type] = "skipped"
            if isinstance(event.payload, dict):
                latest_error = event.payload.get("error_message", latest_error)
        elif event.event_type == "extraction_started":
            extraction_status = "running"
        elif event.event_type == "extraction_completed":
            extraction_status = "completed"
        elif event.event_type == "extraction_failed":
            extraction_status = "failed"
            if isinstance(event.payload, dict):
                latest_error = event.payload.get("error_message", latest_error)

    for attempt in ordered_attempts:
        source_type_states[attempt.source_type] = _source_attempt_status_to_state(attempt.status)
        artifact_counts[attempt.source_type] = attempt.artifacts_fetched
        expected_counts[attempt.source_type] = attempt.artifacts_expected
        if attempt.latest_error:
            latest_error = attempt.latest_error

    # Mark any remaining source types as "waiting" if they have not appeared in events
    for st in scan_source_types:
        if st not in source_type_states:
            source_type_states[st] = "waiting"

    return ScanSnapshotRead(
        id=scan.id,
        repository_id=scan.repository_id,
        status=scan.status,
        depth_preset=scan.depth_preset,
        source_attempts=[ScanSourceAttemptRead.model_validate(attempt) for attempt in ordered_attempts],
        source_type_states=source_type_states,
        artifact_counts=artifact_counts,
        expected_counts=expected_counts,
        extraction_status=extraction_status,
        latest_error=latest_error,
        last_event_id=last_event_id,
        created_at=scan.created_at,
        completed_at=scan.completed_at,
    )


def _source_attempt_status_to_state(status: str) -> str:
    if status == ScanSourceAttemptStatus.COMPLETE.value:
        return "done"
    return status


async def _get_failed_source_types(db: AsyncSession, scan_id: uuid.UUID) -> list[str]:
    """Derive the list of failed source types from the immutable scan_events log."""
    attempts_result = await db.execute(
        select(ScanSourceAttempt)
        .where(
            ScanSourceAttempt.scan_id == scan_id,
            ScanSourceAttempt.status == ScanSourceAttemptStatus.FAILED.value,
        )
        .order_by(ScanSourceAttempt.created_at.asc())
    )
    failed_attempts = [attempt.source_type for attempt in attempts_result.scalars().all()]
    if failed_attempts:
        return failed_attempts

    result = await db.execute(
        select(ScanEvent)
        .where(ScanEvent.scan_id == scan_id, ScanEvent.event_type == "source_failed")
        .order_by(ScanEvent.id.asc())
    )
    return [
        row.payload["source_type"]
        for row in result.scalars().all()
        if isinstance(row.payload, dict) and "source_type" in row.payload
    ]


async def _get_active_scan(db: AsyncSession, session_id: uuid.UUID) -> Scan | None:
    """Check if a PENDING scan exists for this browser session."""
    result = await db.execute(
        select(Scan)
        .join(Scan.repository)
        .where(
            Scan.status == ScanStatus.PENDING,
            Repository.session_id == session_id,
        )
    )
    return result.scalar_one_or_none()


def _resolve_access_token(browser_session: Any, provider: str) -> str | None:
    """Resolve the appropriate VCS access token based on provider."""
    if provider == "github":
        return browser_session.github_access_token
    elif provider == "gitlab":
        return browser_session.gitlab_access_token
    return None


def _source_capability_read(provider: str | None) -> SourceCapabilitiesRead:
    return SourceCapabilitiesRead(
        provider=provider,
        sources=[
            SourceCapabilityRead(
                id=capability.source_type.value,
                label=capability.label,
                provider_support=capability.provider_support,
                implemented=capability.implemented,
                default_selected=capability.default_selected,
                supported=capability.is_supported_for_provider(provider),
                unsupported_reason=capability.reason_for_provider(provider),
            )
            for capability in list_source_capabilities()
        ],
    )


def _raise_source_validation_error(validation: SourceSelectionValidation) -> None:
    detail: dict[str, object] = {
        "message": "Selected source types are not supported for scanning.",
        "invalid_source_types": validation.invalid_source_types,
        "unsupported_source_types": [
            {"source_type": item.source_type, "reason": item.reason} for item in validation.unsupported_source_types
        ],
    }
    raise HTTPException(status_code=422, detail=detail)


# ─────────────────────────────────────────────────────────────────────────────
# Endpoints
# ─────────────────────────────────────────────────────────────────────────────


@router.get(
    "/source-capabilities",
    response_model=SourceCapabilitiesRead,
    operation_id="getSourceCapabilities",
)
async def get_source_capabilities(provider: str | None = None) -> SourceCapabilitiesRead:
    """Return the backend-owned source capability contract for onboarding."""
    if provider is not None and provider not in SUPPORTED_PROVIDERS:
        raise HTTPException(status_code=422, detail=f"Unsupported provider: {provider}")
    return _source_capability_read(provider)


@router.post(
    "",
    response_model=ScanRead,
    status_code=202,
    operation_id="createScan",
)
async def create_scan_endpoint(
    body: ScanCreate,
    db: DbSession,
    browser_session: BrowserSessionDep,
    response: Response,
) -> ScanRead:
    """Create a scan row, register queue, fire background task, return 202 immediately."""
    _set_session_cookie(response, browser_session.id)

    # Enforce D-18: one active scan per session
    existing = await _get_active_scan(db, browser_session.id)
    if existing is not None:
        raise HTTPException(status_code=409, detail="A scan is already in progress.")

    # Parse and resolve the repository
    try:
        parsed_url = repo_service.parse_repository_url(body.repository_url)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    if not body.source_types:
        raise HTTPException(status_code=422, detail="Select at least one source type.")

    source_validation = validate_source_selection(parsed_url.provider, body.source_types)
    if not source_validation.is_valid:
        _raise_source_validation_error(source_validation)

    repository = await repo_service.get_or_create_repository(
        db,
        session_id=browser_session.id,
        provider=parsed_url.provider,
        owner=parsed_url.owner,
        name=parsed_url.name,
        url=parsed_url.canonical_url,
    )

    # Create a durable Scan row
    scan = await scan_service.create_scan(db, repository.id, source_validation.source_types, body.depth_preset)
    await db.commit()  # Commit before task so task can load scan from DB by id

    # Register queue BEFORE create_task to prevent race (RESEARCH.md Pitfall 1)
    queue = scan_service.register_scan_queue(str(scan.id))

    access_token = _resolve_access_token(browser_session, parsed_url.provider)

    _task = asyncio.create_task(
        scan_service.run_scan(
            scan_id=str(scan.id),
            repository_id=str(repository.id),
            source_types=source_validation.source_types,
            depth_preset=body.depth_preset,
            access_token=access_token,
            queue=queue,
        )
    )
    # _task reference prevents GC of the background task before completion
    _ = _task

    return ScanRead.model_validate(scan)


@router.get(
    "/{scan_id}/stream",
    response_class=StreamingResponse,
    operation_id="streamScanEvents",
)
async def stream_scan_events(
    scan_id: uuid.UUID,
    db: DbSession,
    browser_session: BrowserSessionDep,
    last_event_id: Annotated[str | None, Header()] = None,
) -> StreamingResponse:
    """Stream SSE events for a scan. Replays persisted events on reconnect via Last-Event-ID."""
    # Session ownership check (V3/V4 - returns 404 not 403)
    await _get_scan_or_404(db, scan_id, browser_session.id)

    # Validate Last-Event-ID before streaming
    parsed_last_id: int | None = None
    if last_event_id is not None:
        try:
            parsed_last_id = int(last_event_id)
        except ValueError as exc:
            raise HTTPException(status_code=422, detail="Invalid Last-Event-ID: expected integer") from exc

    async def _event_generator() -> AsyncIterator[str]:
        """Generate SSE-formatted text stream."""
        # Replay missed events if reconnecting (D-20 / OBS-04)
        if parsed_last_id is not None:
            async for evt in _replay_events(db, scan_id, parsed_last_id):
                yield _format_sse(evt)

        # Stream from live queue or bail if scan already finished
        queue = scan_service.get_scan_queue(str(scan_id))
        if queue is None:
            return

        while True:
            item = await queue.get()
            if item is scan_service._SENTINEL:
                break
            assert isinstance(item, dict)
            yield _format_sse({"data": item["payload"], "event": item["event_type"], "id": str(item["event_id"])})

    return StreamingResponse(
        _event_generator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.get(
    "/{scan_id}",
    response_model=ScanSnapshotRead,
    operation_id="getScanSnapshot",
)
async def get_scan_snapshot(
    scan_id: uuid.UUID,
    db: DbSession,
    browser_session: BrowserSessionDep,
) -> ScanSnapshotRead:
    """Return the current scan state snapshot for reconnection (D-20, D-21)."""
    scan = await _get_scan_or_404(db, scan_id, browser_session.id)
    return await _build_snapshot(db, scan)


@router.post(
    "/{scan_id}/retry-failed",
    response_model=ScanRead,
    status_code=202,
    operation_id="retryFailedScan",
)
async def retry_failed_scan(
    scan_id: uuid.UUID,
    db: DbSession,
    browser_session: BrowserSessionDep,
) -> ScanRead:
    """Retry only the failed source types on a PARTIAL scan (D-07)."""
    scan = await _get_scan_or_404(db, scan_id, browser_session.id)

    if scan.status != ScanStatus.PARTIAL:
        raise HTTPException(status_code=409, detail="Scan is not in PARTIAL state.")

    failed_types = await _get_failed_source_types(db, scan_id)
    if not failed_types:
        raise HTTPException(status_code=409, detail="No failed source types found to retry.")

    # Reset scan state for retry (D-07: reuse existing scan row)
    scan.status = ScanStatus.PENDING
    scan.completed_at = None
    db.add(scan)
    await db.commit()

    # Load the repository for access token resolution
    repository = await db.get(Repository, scan.repository_id)
    if repository is None:
        raise HTTPException(status_code=404, detail="Scan not found.")

    access_token = _resolve_access_token(browser_session, repository.provider)

    # Register queue BEFORE create_task to prevent race (RESEARCH.md Pitfall 1)
    queue = scan_service.register_scan_queue(str(scan.id))

    _task = asyncio.create_task(
        scan_service.run_scan(
            scan_id=str(scan.id),
            repository_id=str(scan.repository_id),
            source_types=failed_types,
            depth_preset=scan.depth_preset or "standard",
            access_token=access_token,
            queue=queue,
        )
    )
    _ = _task  # prevent GC before completion

    return ScanRead.model_validate(scan)


# ─────────────────────────────────────────────────────────────────────────────
# SSE formatting
# ─────────────────────────────────────────────────────────────────────────────


def _format_sse(event: dict[str, Any]) -> str:
    """Format a dict with event/data/id keys into SSE wire format."""
    import json

    lines: list[str] = []
    if "event" in event:
        lines.append(f"event: {event['event']}")
    if "id" in event:
        lines.append(f"id: {event['id']}")
    if "data" in event:
        data = event["data"]
        if isinstance(data, (dict, list)):
            data = json.dumps(data)
        lines.append(f"data: {data}")
    lines.append("")
    lines.append("")
    return "\n".join(lines)
