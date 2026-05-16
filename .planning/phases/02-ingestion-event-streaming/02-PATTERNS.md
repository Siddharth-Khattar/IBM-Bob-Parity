# Phase 2: Ingestion & Event Streaming - Pattern Map

**Mapped:** 2026-05-16
**Files analyzed:** 9 new/modified files
**Analogs found:** 9 / 9

---

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `backend/app/db/models/scan_event.py` | model | event-driven | `backend/app/db/models/source_artifact.py` | role-match |
| `backend/app/schemas/scan.py` | model/DTO | request-response | `backend/app/schemas/repository.py` | exact |
| `backend/app/services/scan_service.py` | service | event-driven | `backend/app/services/scan_service.py` (self) | exact (refactor) |
| `backend/app/api/v1/scans.py` | controller | streaming + request-response | `backend/app/api/v1/repos.py` | role-match |
| `backend/app/db/migrations/versions/XXXX_phase2_events.py` | migration | batch | `backend/app/db/migrations/versions/193d74b1df83_phase1_foundation.py` | exact |
| `frontend/src/hooks/use-scan-stream.ts` | hook | event-driven (SSE) | `frontend/src/hooks/use-html-dark-class.ts` | role-match |
| `frontend/src/components/onboarding/depth-preset-chips.tsx` | component | request-response | `frontend/src/components/onboarding/source-type-grid.tsx` | role-match |
| `frontend/src/components/onboarding/scan-progress-grid.tsx` | component | event-driven | `frontend/src/components/onboarding/source-type-grid.tsx` | exact |
| `frontend/src/api/scans.ts` | utility/adapter | request-response | `frontend/src/api/repos.ts` | exact |

---

## Pattern Assignments

### `backend/app/db/models/scan_event.py` (model, event-driven)

**Analog:** `backend/app/db/models/source_artifact.py`

**Imports pattern** (lines 1-16 of source_artifact.py):
```python
# ABOUTME: ScanEvent ORM model storing append-only SSE event log per scan.
# ABOUTME: BIGSERIAL id enables efficient WHERE scan_id=X AND id > last_seen replay queries.

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import BigInteger, DateTime, ForeignKey, Index, String, func
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.ext.mutable import MutableDict
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
```

**Core model pattern** (source_artifact.py lines 26-41 - use JSONB + FK to scan, but use BigInteger PK instead of UUID):
```python
class ScanEvent(Base):
    __tablename__ = "scan_events"

    # BigInteger / BIGSERIAL - serves as the SSE Last-Event-ID for replay
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    scan_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("scans.id"), nullable=False)
    event_type: Mapped[str] = mapped_column(String(64), nullable=False)
    payload: Mapped[dict] = mapped_column(MutableDict.as_mutable(JSONB), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    __table_args__ = (Index("ix_scan_events_scan_id_id", "scan_id", "id"),)
```

**Key differences from source_artifact.py:**
- PK is `BigInteger` (BIGSERIAL) not `UUID` - serves as SSE `Last-Event-ID`
- No `content_hash` deduplication - events are append-only, never deduped
- Composite index on `(scan_id, id)` is required for efficient replay - not optional

---

### `backend/app/schemas/scan.py` (DTO, request-response + event-driven)

**Analog:** `backend/app/schemas/scan.py` (self, extend) + `backend/app/schemas/repository.py`

**Existing content to preserve** (scan.py lines 1-26 - all of it):
```python
# ABOUTME: Pydantic DTOs for scan creation, reading, and artifact count reporting.
# ABOUTME: ScanRead maps directly from the Scan ORM model via from_attributes.

from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel


class ScanCreate(BaseModel):
    repository_url: str
    source_types: list[str]
    # ADD: depth_preset: Literal["quick", "standard", "deep"] = "standard"


class ScanRead(BaseModel):
    id: uuid.UUID
    repository_id: uuid.UUID
    source_types: list[str]
    status: str
    artifact_count: int
    created_at: datetime
    # ADD: depth_preset: str | None = None
    # ADD: completed_at: datetime | None = None

    model_config = {"from_attributes": True}


class ArtifactCountsRead(BaseModel):
    source_type: str
    count: int
```

**New DTO pattern to add** (follow repository.py lines 12-40 for clean BaseModel style):
```python
from typing import Literal

# Depth preset type - Pydantic validates this Literal; no raw ints exposed
DepthPreset = Literal["quick", "standard", "deep"]

class ScanEventRead(BaseModel):
    """SSE event payload shape - matches what scan_events.payload stores."""
    event_type: str
    source_type: str | None = None
    artifacts_fetched: int | None = None
    artifacts_expected: int | None = None
    error_message: str | None = None
    total_artifacts: int | None = None
    duration_seconds: float | None = None

class ScanSnapshotRead(BaseModel):
    """Current scan state for reconnect - returned by GET /scans/{id}."""
    id: uuid.UUID
    status: str
    depth_preset: str | None
    source_type_states: dict[str, str]   # source_type -> "waiting"|"fetching"|"done"|"failed"
    artifact_counts: dict[str, int]       # source_type -> fetched count
    last_event_id: int | None
    created_at: datetime
    completed_at: datetime | None = None

    model_config = {"from_attributes": False}
```

---

### `backend/app/services/scan_service.py` (service, event-driven - refactor)

**Analog:** `backend/app/services/scan_service.py` (self - refactor existing `ingest_artifacts`)

**Existing logger pattern** (scan_service.py lines 1-18 - keep ABOUTME + logger):
```python
# ABOUTME: Scan orchestration service managing scan lifecycle, artifact ingestion, and SSE event emission.
# ABOUTME: Maintains a module-level queue registry for in-process scan-to-SSE bridging.

from __future__ import annotations

import asyncio
import uuid
from datetime import UTC, datetime

from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.repository import Repository
from app.db.models.scan import Scan, ScanStatus
from app.db.models.scan_event import ScanEvent
from app.db.models.source_artifact import SourceArtifact
from app.logging import get_logger
from app.services.repo_service import get_vcs_adapter
from app.vcs.adapter import SourceType

_logger = get_logger("app.services.scan_service")
```

**Queue registry pattern** (new - module level, safe for single Uvicorn worker):
```python
# Module-level scan queue registry - safe because Cloud Run uses single Uvicorn worker
_SENTINEL = object()  # signals stream end to SSE generator
_active_scan_queues: dict[str, asyncio.Queue[object]] = {}


def register_scan_queue(scan_id: str) -> asyncio.Queue[object]:
    """Create and register a queue for a scan BEFORE asyncio.create_task is called."""
    q: asyncio.Queue[object] = asyncio.Queue(maxsize=50)
    _active_scan_queues[scan_id] = q
    return q


def get_scan_queue(scan_id: str) -> asyncio.Queue[object] | None:
    return _active_scan_queues.get(scan_id)


def deregister_scan_queue(scan_id: str) -> None:
    _active_scan_queues.pop(scan_id, None)
```

**Background task session pattern** (refactor of ingest_artifacts - own session, not request-scoped):
```python
async def run_scan(
    scan_id: str,
    repository_id: str,
    source_types: list[str],
    depth_preset: str,
    access_token: str | None,
    queue: asyncio.Queue[object],
) -> None:
    """Background task: fetch artifacts sequentially, emit SSE events, persist to DB.

    Creates its own AsyncSession from _session_factory - NEVER reuses the POST request's
    session. SQLAlchemy async sessions are not safe to share across asyncio task boundaries.
    """
    from app.db.session import _session_factory  # module-level factory

    if _session_factory is None:
        _logger.error("session_factory_unavailable", scan_id=scan_id)
        await queue.put(_SENTINEL)
        return

    async with _session_factory() as db:
        try:
            # ... fetch loop with queue.put_nowait(event_dict) + INSERT scan_events
            await db.commit()
        except Exception:
            await db.rollback()
            _logger.exception("run_scan_failed", scan_id=scan_id)
            raise
        finally:
            await queue.put(_SENTINEL)
            deregister_scan_queue(scan_id)
```

**Event emission + persistence pattern** (dual-write: queue for live, DB for replay):
```python
async def _emit_event(
    db: AsyncSession,
    queue: asyncio.Queue[object],
    scan_id: uuid.UUID,
    event_type: str,
    payload: dict,
) -> None:
    """Write event to scan_events table AND put on queue for live SSE stream."""
    event = ScanEvent(scan_id=scan_id, event_type=event_type, payload=payload)
    db.add(event)
    await db.flush()  # populates event.id (BIGSERIAL)
    # Put enriched dict on queue so SSE generator has the DB-assigned id
    try:
        queue.put_nowait({"event_type": event_type, "payload": payload, "event_id": event.id})
    except asyncio.QueueFull:
        _logger.warning("scan_queue_full", scan_id=str(scan_id), event_type=event_type)
```

**create_scan signature** (extend existing - add depth_preset parameter):
```python
async def create_scan(
    db: AsyncSession,
    repository_id: uuid.UUID,
    source_types: list[str],
    depth_preset: str = "standard",  # ADD this param
) -> Scan:
    """Persist a new Scan row with PENDING status. Returns the flushed Scan instance."""
    scan = Scan(
        repository_id=repository_id,
        source_types=source_types,
        status=ScanStatus.PENDING,
        depth_preset=depth_preset,   # ADD this field
    )
    # ... rest unchanged
```

---

### `backend/app/api/v1/scans.py` (controller, streaming + request-response)

**Analog:** `backend/app/api/v1/repos.py`

**Imports pattern** (repos.py lines 1-18 - mirror this structure):
```python
# ABOUTME: Scan API endpoints: initiate scan (POST 202), stream events (GET SSE), snapshot (GET).
# ABOUTME: POST fires asyncio.create_task and returns immediately; SSE endpoint reads per-scan queue.

from __future__ import annotations

import asyncio
import uuid
from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import APIRouter, Header, HTTPException, Response
from fastapi.sse import EventSourceResponse, ServerSentEvent
from sqlalchemy import select

from app.api.deps import BrowserSessionDep, DbSession
from app.config import get_settings
from app.db.models.scan import Scan, ScanStatus
from app.db.models.scan_event import ScanEvent
from app.schemas.scan import ScanCreate, ScanRead, ScanSnapshotRead
from app.services import scan_service

router = APIRouter(prefix="/scans", tags=["scans"])
```

**POST endpoint pattern** (refactor of existing create_scan_endpoint - return 202, fire task):
```python
@router.post("", response_model=ScanRead, status_code=202, operation_id="createScan")
async def create_scan_endpoint(
    body: ScanCreate,
    db: DbSession,
    browser_session: BrowserSessionDep,
    response: Response,
) -> ScanRead:
    """Create a scan row, register queue, fire background task, return 202 immediately."""
    _set_session_cookie(response, browser_session.id)

    # Enforce D-18: one active scan per session
    existing = await scan_service.get_active_scan(db, browser_session.id)
    if existing:
        raise HTTPException(status_code=409, detail="A scan is already in progress.")

    # ... parse URL, get/create repository (same pattern as existing endpoint)

    scan = await scan_service.create_scan(db, repository.id, body.source_types, body.depth_preset)
    await db.commit()  # commit before task so task can load scan from DB by id

    # Register queue BEFORE create_task to prevent race (see RESEARCH.md Pitfall 1)
    queue = scan_service.register_scan_queue(str(scan.id))
    asyncio.create_task(scan_service.run_scan(
        scan_id=str(scan.id),
        repository_id=str(repository.id),
        source_types=body.source_types,
        depth_preset=body.depth_preset,
        access_token=access_token,
        queue=queue,
    ))

    return ScanRead.model_validate(scan)
```

**SSE endpoint pattern** (new - follow repos.py GET endpoint structure for auth guards):
```python
@router.get(
    "/{scan_id}/stream",
    response_class=EventSourceResponse,
    operation_id="streamScanEvents",
)
async def stream_scan_events(
    scan_id: uuid.UUID,
    db: DbSession,
    browser_session: BrowserSessionDep,
    last_event_id: Annotated[str | None, Header()] = None,
) -> AsyncIterator[ServerSentEvent]:
    """Stream SSE events for a scan. Replays persisted events on reconnect via Last-Event-ID."""
    # Session ownership check (V3/V4 from RESEARCH.md security section)
    scan = await _get_scan_or_404(db, scan_id, browser_session.id)

    # Replay missed events if reconnecting (D-20 / OBS-04)
    if last_event_id is not None:
        async for evt in _replay_events(db, scan_id, int(last_event_id)):
            yield evt

    # Stream from live queue or bail if scan already finished
    queue = scan_service.get_scan_queue(str(scan_id))
    if queue is None:
        return  # scan complete - caller reads snapshot via GET /scans/{id}

    while True:
        item = await queue.get()
        if item is scan_service._SENTINEL:
            break
        assert isinstance(item, dict)
        yield ServerSentEvent(
            data=item["payload"],
            event=item["event_type"],
            id=str(item["event_id"]),
        )
```

**404 guard + replay helper pattern** (follow repos.py lines 85-89 session ownership check):
```python
async def _get_scan_or_404(
    db: AsyncSession, scan_id: uuid.UUID, session_id: uuid.UUID
) -> Scan:
    """Return 404 for both missing and unauthorized scans to avoid confirming existence."""
    result = await db.execute(
        select(Scan).join(Scan.repository).where(
            Scan.id == scan_id,
            Repository.session_id == session_id,
        )
    )
    scan = result.scalar_one_or_none()
    if scan is None:
        raise HTTPException(status_code=404, detail="Scan not found.")
    return scan


async def _replay_events(
    db: AsyncSession, scan_id: uuid.UUID, after_id: int
) -> AsyncIterator[ServerSentEvent]:
    """Yield persisted events after after_id, ordered by id ASC (required for correct replay)."""
    result = await db.execute(
        select(ScanEvent)
        .where(ScanEvent.scan_id == scan_id, ScanEvent.id > after_id)
        .order_by(ScanEvent.id.asc())  # ORDER BY required - see RESEARCH.md Pitfall 3
    )
    for row in result.scalars():
        yield ServerSentEvent(data=row.payload, event=row.event_type, id=str(row.id))
```

---

### `backend/app/db/migrations/versions/XXXX_phase2_events.py` (migration, batch)

**Analog:** `backend/app/db/migrations/versions/193d74b1df83_phase1_foundation.py`

**File header pattern** (phase1_foundation.py lines 1-18 - copy exactly, update revision metadata):
```python
"""phase2_events

Revision ID: <generated>
Revises: 193d74b1df83
Create Date: <generated>
"""

from __future__ import annotations

from collections.abc import Sequence

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "<generated>"
down_revision: str | None = "193d74b1df83"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None
```

**upgrade() pattern** (phase1_foundation.py lines 22-104 - use same op.create_table style):
```python
def upgrade() -> None:
    # Add depth_preset to scans (nullable - existing scans have no preset)
    op.add_column("scans", sa.Column("depth_preset", sa.String(length=16), nullable=True))

    # Create scan_events append-only event log table
    op.create_table(
        "scan_events",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("scan_id", sa.UUID(), nullable=False),
        sa.Column("event_type", sa.String(length=64), nullable=False),
        sa.Column("payload", postgresql.JSONB(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("(CURRENT_TIMESTAMP)"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["scan_id"], ["scans.id"], name=op.f("fk_scan_events_scan_id_scans")
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_scan_events")),
    )
    # Composite index for efficient replay: WHERE scan_id=X AND id > last_seen
    op.create_index("ix_scan_events_scan_id_id", "scan_events", ["scan_id", "id"])
```

**Key notes:**
- No `ALTER TYPE ADD VALUE` needed - `status` column is `String(16)` (verified in scan.py line 29). Adding `PARTIAL` to `ScanStatus` StrEnum is a Python-only change.
- `depth_preset` column is nullable so existing PENDING/COMPLETED rows are unaffected.
- Use `op.f()` wrapper on FK/PK names to match the Phase 1 naming convention (e.g., `op.f("fk_scan_events_scan_id_scans")`).

---

### `frontend/src/hooks/use-scan-stream.ts` (hook, event-driven SSE)

**Analog:** `frontend/src/hooks/use-html-dark-class.ts`

**File header + imports pattern** (use-html-dark-class.ts lines 1-5):
```typescript
// ABOUTME: React hook managing a native EventSource connection to the scan SSE stream.
// ABOUTME: Handles reconnection via Last-Event-ID and persists last event ID to sessionStorage.

import { useEffect, useRef, useState } from "react";
import { logger } from "@/lib/logger";
```

**Hook structure pattern** (use-html-dark-class.ts lines 11-44 - useEffect + cleanup):
```typescript
// Types for the hook's return value - discriminated union of card states
export type SourceTypeState = "waiting" | "fetching" | "done" | "failed";

export type ScanProgressState = {
  sourceTypeStates: Record<string, SourceTypeState>;
  artifactCounts: Record<string, number>;
  expectedCounts: Record<string, number>;
  scanStatus: "active" | "completed" | "partial" | "failed" | null;
  lastEventId: number | null;
  errorMessage: string | null;
};

const INITIAL_STATE: ScanProgressState = {
  sourceTypeStates: {},
  artifactCounts: {},
  expectedCounts: {},
  scanStatus: null,
  lastEventId: null,
  errorMessage: null,
};

export function useScanStream(scanId: string | null): ScanProgressState {
  const [state, setState] = useState<ScanProgressState>(INITIAL_STATE);
  // useRef for stable EventSource reference across renders - same pattern as MutationObserver ref
  const esRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (!scanId) return;

    // EventSource auto-sends Last-Event-ID on reconnect within the same session
    // withCredentials required for parity_session cookie (RESEARCH.md Security / Pitfall 4)
    const es = new EventSource(`/api/v1/scans/${scanId}/stream`, { withCredentials: true });
    esRef.current = es;

    // ... addEventListener per event_type, setState on each

    // cleanup - same pattern as observer.disconnect() in use-html-dark-class.ts
    return () => {
      es.close();
      esRef.current = null;
    };
  }, [scanId]);

  return state;
}
```

**Event handler pattern** (use discriminated event types from SSE, not generic `onmessage`):
```typescript
es.addEventListener("source_fetching", (e: MessageEvent) => {
  const data = JSON.parse(e.data) as { source_type: string; artifacts_expected: number };
  const eventId = e.lastEventId ? parseInt(e.lastEventId, 10) : null;
  setState((prev) => ({
    ...prev,
    lastEventId: eventId,
    sourceTypeStates: { ...prev.sourceTypeStates, [data.source_type]: "fetching" },
    expectedCounts: { ...prev.expectedCounts, [data.source_type]: data.artifacts_expected },
  }));
});

es.addEventListener("source_complete", (e: MessageEvent) => {
  const data = JSON.parse(e.data) as { source_type: string; artifacts_fetched: number };
  setState((prev) => ({
    ...prev,
    lastEventId: e.lastEventId ? parseInt(e.lastEventId, 10) : prev.lastEventId,
    sourceTypeStates: { ...prev.sourceTypeStates, [data.source_type]: "done" },
    artifactCounts: { ...prev.artifactCounts, [data.source_type]: data.artifacts_fetched },
  }));
});

es.addEventListener("scan_complete", (e: MessageEvent) => {
  const data = JSON.parse(e.data) as { status: string; total_artifacts: number };
  setState((prev) => ({
    ...prev,
    scanStatus: data.status as ScanProgressState["scanStatus"],
  }));
  es.close();  // scan is done, no more events
});

es.onerror = () => {
  logger.warn("scan_stream_error", { scanId });
  // Browser auto-reconnects with Last-Event-ID - do not close here
};
```

---

### `frontend/src/components/onboarding/depth-preset-chips.tsx` (component, request-response)

**Analog:** `frontend/src/components/onboarding/source-type-grid.tsx`

**File header + imports pattern** (source-type-grid.tsx lines 1-18 - mirror structure):
```typescript
// ABOUTME: Depth preset chip selector for scan configuration (D-01, D-04).
// ABOUTME: Quick/Standard/Deep chips control artifact fetch limits across all source types.

import { cn } from "@/lib/utils";
```

**Props + data config pattern** (source-type-grid.tsx lines 19-45):
```typescript
// Exhaustive tuple matching the backend Literal["quick", "standard", "deep"]
type DepthPreset = "quick" | "standard" | "deep";

type PresetConfig = {
  id: DepthPreset;
  label: string;
  hint: string;
};

const PRESETS: PresetConfig[] = [
  { id: "quick",    label: "Quick",    hint: "~20 PRs, ~30 commits" },
  { id: "standard", label: "Standard", hint: "~50 PRs, ~75 commits" },
  { id: "deep",     label: "Deep",     hint: "~100 PRs, ~150 commits" },
];

type DepthPresetChipsProps = {
  value: DepthPreset;
  onChange: (value: DepthPreset) => void;
};
```

**Chip rendering pattern** (design-system chip class from CLAUDE.md + source-type-grid toggle pattern):
```typescript
export function DepthPresetChips({ value, onChange }: DepthPresetChipsProps) {
  return (
    <div className="flex gap-2" role="radiogroup" aria-label="Scan depth">
      {PRESETS.map((preset) => (
        <button
          key={preset.id}
          type="button"
          role="radio"
          aria-checked={value === preset.id}
          onClick={() => onChange(preset.id)}
          className={cn(
            // .chip from DESIGN_SYSTEM.md; bg-brand for active CTA (CLAUDE.md constraint)
            "chip rounded-sm px-3 py-1.5 font-utility text-[13px] tracking-[0.08em] transition-all duration-160",
            value === preset.id
              ? "bg-brand text-white"
              : "bg-surface-1 text-ink-soft hover:bg-surface-2",
          )}
        >
          {preset.label}
          <span className="ml-1.5 text-[11px] opacity-70">{preset.hint}</span>
        </button>
      ))}
    </div>
  );
}
```

---

### `frontend/src/components/onboarding/scan-progress-grid.tsx` (component, event-driven)

**Analog:** `frontend/src/components/onboarding/source-type-grid.tsx` + `frontend/src/components/ui/toggle-card.tsx`

**File header + imports** (source-type-grid.tsx lines 1-18):
```typescript
// ABOUTME: Progress grid showing per-source-type scan state during active ingestion (D-14).
// ABOUTME: Cards transition waiting -> fetching -> done/failed; consumes useScanStream state.

import type { LucideIcon } from "lucide-react";
import { AlertTriangle, CheckCircle2, Clock, Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";
import type { SourceTypeState } from "@/hooks/use-scan-stream";
```

**Props pattern** (source-type-grid.tsx lines 41-45 for similar shape):
```typescript
type SourceTypeProgressConfig = {
  id: string;
  label: string;
  icon: LucideIcon;
};

type ScanProgressGridProps = {
  sourceTypes: SourceTypeProgressConfig[];
  states: Record<string, SourceTypeState>;        // from useScanStream
  artifactCounts: Record<string, number>;          // fetched so far
  expectedCounts: Record<string, number>;          // from probe estimates
  errors: Record<string, string>;                  // source_type -> error message
};
```

**Card state rendering pattern** (source-type-grid.tsx lines 57-113 - map over items, apply state classes):
```typescript
// Card visual state using design system semantic tokens (CLAUDE.md design-system constraint)
const STATE_CLASSES: Record<SourceTypeState, string> = {
  waiting:  "opacity-50",                             // dimmed (D-14)
  fetching: "border-brand/30 bg-brand-soft",          // animated (D-14)
  done:     "border-success/20 bg-success-bg",        // checkmark (D-14)
  failed:   "border-danger/20 bg-danger-bg",          // warning (D-14)
};

// State icons - same lucide pattern as source-type-grid.tsx
const STATE_ICONS: Record<SourceTypeState, LucideIcon | null> = {
  waiting: Clock,
  fetching: Loader2,   // apply animate-spin className
  done: CheckCircle2,
  failed: AlertTriangle,
};
```

**Animation pattern** (onboarding-page.tsx lines 154-157 + CLAUDE.md 280ms reveal):
```typescript
// Card state transitions use design system 280ms reveal timing
// cn("transition-all duration-[280ms]", STATE_CLASSES[state])
// Fetching state gets animated border: "animate-pulse" or "ring-2 ring-brand/40 animate-pulse"
```

---

### `frontend/src/api/scans.ts` (utility/adapter, request-response)

**Analog:** `frontend/src/api/repos.ts` (exact match - same pattern)

**Full file pattern** (repos.ts lines 1-63 - mirror completely):
```typescript
// ABOUTME: API adapter for scan endpoints: creation, status snapshot, and retry.
// ABOUTME: Wraps generated SDK calls with structured ApiError and logger integration.

import {
  createScan as createScanSdk,
  // ADD: getScanSnapshot as getScanSnapshotSdk (after OpenAPI regen)
} from "@shared/api/generated/sdk.gen";
import type { ScanCreate, ScanRead } from "@shared/api/generated/types.gen";
import { logger } from "@/lib/logger";
```

**ApiError + extractStatusCode pattern** (repos.ts lines 16-26 - copy exactly, not re-define):
```typescript
// NOTE: ApiError is already defined in repos.ts - import from there rather than redefine
// The scan adapter in scans.ts should import ApiError from "@/api/repos" or move it to
// a shared "@/api/errors.ts" module. Do NOT duplicate the class.
export { ApiError } from "@/api/repos";
```

**Adapter function pattern** (repos.ts lines 35-43):
```typescript
export async function createScan(payload: ScanCreate): Promise<ScanRead> {
  try {
    const result = await createScanSdk({ body: payload });
    return result.data as ScanRead;
  } catch (error: unknown) {
    logger.error("createScan failed", { repositoryUrl: payload.repository_url });
    throw new ApiError("Failed to create scan", extractStatusCode(error), error);
  }
}

// New adapter for reconnect snapshot (D-20, D-21)
export async function getScanSnapshot(scanId: string): Promise<ScanSnapshotRead> {
  try {
    // After OpenAPI regen this imports getScanSnapshotSdk
    const result = await fetch(`/api/v1/scans/${scanId}`, { credentials: "include" });
    if (!result.ok) throw Object.assign(new Error("snapshot fetch failed"), { status: result.status });
    return result.json() as Promise<ScanSnapshotRead>;
  } catch (error: unknown) {
    logger.error("getScanSnapshot failed", { scanId });
    throw new ApiError("Failed to get scan snapshot", extractStatusCode(error), error);
  }
}
```

---

## Shared Patterns

### Authentication / Session Guard
**Source:** `backend/app/api/deps.py` lines 17-25 + `backend/app/api/v1/repos.py` lines 85-89
**Apply to:** All new controller endpoints in `scans.py`

```python
# BrowserSessionDep already handles session creation/resolution
# Additional ownership check for scan-specific resources:
if scan.repository.session_id != browser_session.id:
    raise HTTPException(status_code=404, detail="Scan not found.")  # 404 not 403 (security)
```

### Transaction Boundary
**Source:** `backend/app/db/session.py` lines 40-58
**Apply to:** `scan_service.py` (both request handler path and background task path)

```python
# Request-scoped session (POST endpoint): commit happens in get_session() dependency
# Background task: explicitly commit/rollback inside run_scan()
async with _session_factory() as db:
    try:
        # ... work
        await db.commit()
    except Exception:
        await db.rollback()
        raise
```

**Critical rule:** Services use `db.flush()` (not `db.commit()`) within request scope. Background tasks own their commit. This contract is enforced by `get_session()` in `session.py`.

### Structured Logging
**Source:** `backend/app/services/scan_service.py` lines 18, 34, 71, 89-94
**Apply to:** All new service functions in `scan_service.py`

```python
_logger = get_logger("app.services.scan_service")

# Structured key=value args (not f-strings):
_logger.info("scan_event_emitted", scan_id=str(scan.id), event_type=event_type)
_logger.exception("fetch_failed", source_type=source_type, scan_id=str(scan_id))
_logger.warning("scan_queue_full", scan_id=scan_id, event_type=event_type)
```

### Frontend Error Handling
**Source:** `frontend/src/api/repos.ts` lines 16-33
**Apply to:** `frontend/src/api/scans.ts`, `frontend/src/hooks/use-scan-stream.ts`

```typescript
// ApiError is the stable error boundary type for all adapter functions
// extractStatusCode normalizes SDK errors to HTTP status codes
// logger.error before throwing so diagnostics reach the log even if caller swallows
```

### Design System Tokens
**Source:** `CLAUDE.md` design constraints + `frontend/src/components/onboarding/source-type-grid.tsx`
**Apply to:** `depth-preset-chips.tsx`, `scan-progress-grid.tsx`

```typescript
// CTA active state: bg-brand (not bg-primary)
// Semantic colors for states: text-success, bg-success-bg, text-danger, bg-danger-bg, bg-warning-bg
// Font classes: font-display for headings, font-utility for labels/eyebrows
// Motion timing: duration-160 (hover/click), duration-[280ms] (reveal/expand)
// Card surfaces: surface-card, glass-panel, surface-1, surface-2
```

### ABOUTME Comments
**Source:** Every existing file in `backend/app/` and `frontend/src/`
**Apply to:** All new files

```python
# ABOUTME: [What this file IS - role and responsibility in one line]
# ABOUTME: [Key contract or non-obvious constraint in one line]
```

---

## No Analog Found

All files in scope have close analogs in the codebase. No files require falling back to RESEARCH.md patterns exclusively.

| File | Closest Partial Analog | Note |
|------|------------------------|------|
| `use-scan-stream.ts` | `use-html-dark-class.ts` | Only existing hook; pattern is useEffect + external subscription cleanup. SSE-specific logic has no precedent but research examples are authoritative. |
| `scan_event.py` | `source_artifact.py` | JSONB + FK pattern is identical; BigInteger PK is the only novel element. |

---

## Critical Implementation Constraints

Extracted from RESEARCH.md pitfalls - planners must flag these in task acceptance criteria:

1. **Queue registration order:** `register_scan_queue(scan_id)` in the POST handler BEFORE `asyncio.create_task(run_scan(...))`. Reversed order causes the SSE client to see `queue is None` immediately.

2. **Background task owns its session:** `run_scan()` calls `async with _session_factory() as db:` internally. It must NOT accept a `DbSession` parameter from the POST request.

3. **Replay ORDER BY:** `_replay_events()` query must include `ORDER BY ScanEvent.id ASC`. Without it, PostgreSQL may return rows out of heap order.

4. **PARTIAL status is code-only:** `ScanStatus.PARTIAL = "partial"` added to the StrEnum in `scan.py` requires no Alembic migration (column is `String(16)`).

5. **ApiError deduplication:** `ApiError` class exists in both `repos.ts` and `scans.ts` currently. Planner should move it to a shared `frontend/src/api/errors.ts` or export it from `repos.ts` and import in `scans.ts`.

---

## Metadata

**Analog search scope:** `backend/app/**`, `frontend/src/**`
**Files scanned:** 18 Python files, 28 TypeScript files
**Pattern extraction date:** 2026-05-16
