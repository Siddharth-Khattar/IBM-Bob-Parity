# Phase 2: Ingestion & Event Streaming - Research

**Researched:** 2026-05-16
**Domain:** FastAPI SSE, async background tasks, PostgreSQL event sourcing, React EventSource
**Confidence:** HIGH

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Scan Depth Configuration**
- D-01: Quick (~20 PRs, ~30 commits), Standard (~50 PRs, ~75 commits), Deep (~100 PRs, ~150 commits) as selectable chips
- D-02: Depth is global across all source types
- D-03: Deep preset capped at 100 PRs / 150 commits - not unlimited
- D-04: Depth preset chips appear below source-type cards and above Start Scan button

**Error Resilience**
- D-05: Skip-and-continue on source-type failure; mark failed types, continue fetching others
- D-06: Inline warning per source-type card with short message (e.g., "PRs: failed (rate limited)")
- D-07: Retry failed types button re-runs only failed source types, keeps existing artifacts
- D-08: Three-state scan status: completed (all succeeded), partial (some failed), failed (nothing worked). Adds PARTIAL to existing PENDING/COMPLETED/FAILED enum.

**SSE Event Design**
- D-09: Per-source-type lifecycle events at boundaries: "fetching PRs", "PRs complete (42 artifacts)", "fetching issues". ~10-15 events per scan.
- D-10: Events include running artifact counts: artifacts_fetched and artifacts_expected (from probe estimates). Frontend shows "24/142 PRs fetched" per card.
- D-11: Events persisted in PostgreSQL with scan_id, sequential event_id, event_type, JSONB payload. Reconnection queries WHERE scan_id = X AND event_id > last_seen.
- D-12: Periodic heartbeat event (~15 seconds) while scan is active.

**Progress UX**
- D-13: Same-page transition - source-type cards transform from selection toggles into progress indicators
- D-14: Card states: waiting (dimmed), fetching (animated border/spinner with count), done (checkmark with count), failed (warning icon with message)
- D-15: Scan completion shows summary (total artifacts, source types succeeded/failed, duration) then CTA button
- D-16: No time estimates - show artifact counts only

**Scan Execution Model**
- D-17: In-process async task. createScan creates Scan row, returns immediately, kicks off asyncio.create_task. SSE endpoint streams from this task.
- D-18: One active scan at a time per browser session.

**Fetching Strategy**
- D-19: Sequential source-type fetching (current pattern). One at a time: PRs, then commits, then issues, etc.

**Reconnection UX**
- D-20: Auto-reconnect to live progress on page return (detect active scan, fetch snapshot, reconnect SSE)
- D-21: If scan finished while away, show completed summary directly

### Claude's Discretion
No areas deferred to Claude's discretion. All decisions were made explicitly.

### Deferred Ideas (OUT OF SCOPE)
None - discussion stayed within phase scope.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| SCAN-02 | User can initiate a bounded initial scan (defaulting to ~20 recent PRs/MRs and ~30 recent commits) with configurable source depth | Depth presets map to limit params already on VCS adapter fetch methods; `ScanCreate` DTO needs `depth_preset` field |
| OBS-01 | System streams scan lifecycle events to the frontend through SSE with graceful recovery and REST polling fallback | FastAPI 0.136.1 has native `fastapi.sse.EventSourceResponse`; async generator + asyncio.Queue connects background scan task to SSE endpoint |
| OBS-04 | System supports scan event replay with snapshot and after=event_id reconnection for dropped browser sessions | `scan_events` table with BIGSERIAL event_id enables `WHERE scan_id = X AND event_id > ?` replay; FastAPI `Last-Event-ID` header support is native |
</phase_requirements>

---

## Summary

Phase 2 adds three orthogonal capabilities on top of Phase 1's working scan pipeline: (1) bounded depth presets controlling how many artifacts each adapter fetches, (2) real-time SSE progress streaming via a persisted event log, and (3) reconnection-safe state recovery from a PostgreSQL snapshot plus event replay.

The FastAPI backend (v0.136.1) ships native SSE support via `fastapi.sse.EventSourceResponse` and `ServerSentEvent`, which makes the streaming layer dependency-free. The architecture uses a per-scan `asyncio.Queue` as an in-memory bridge from the background scan task to the SSE generator. Events are simultaneously written to a `scan_events` PostgreSQL table, giving durable storage for replay. This dual-write pattern (queue for live streaming, table for replay) satisfies both OBS-01 and OBS-04 without Redis or a message broker, which is safe because Cloud Run runs single-worker Uvicorn (no `--workers` flag in `docker-bake.hcl`).

The frontend needs a custom React hook managing an `EventSource` instance (not TanStack Query, which is pull-based), with reconnection logic that reads `Last-Event-ID` automatically from the browser's `EventSource` implementation. On reconnect, the server queries missed events from PostgreSQL and replays them before resuming the live stream. The `ScanStatus` enum in `scan.py` uses `String(16)` (not a native PG enum type), so adding PARTIAL requires only a code addition - no `ALTER TYPE ADD VALUE` autocommit migration is needed.

**Primary recommendation:** Use FastAPI native `fastapi.sse.EventSourceResponse` with a per-scan `asyncio.Queue` bridging the background `ingest_artifacts` task to the SSE generator, with dual-write to a `scan_events` PostgreSQL table for replay. This requires zero new Python dependencies and no external message broker.

---

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Depth preset selection UI | Browser/Client | - | Pure UI state; no server involvement until scan start |
| Scan initiation (POST) | API/Backend | - | Creates Scan row, kicks off asyncio.create_task, returns scan_id |
| Artifact fetching with depth | API/Backend | - | Passes limit param to VCS adapter fetch methods |
| SSE event emission | API/Backend | - | Async generator reads from per-scan asyncio.Queue |
| SSE event persistence | Database/Storage | API/Backend | Background task writes events to scan_events table for replay |
| SSE event replay on reconnect | API/Backend | Database/Storage | Queries scan_events WHERE event_id > last_seen, then resumes live stream |
| Heartbeat generation | API/Backend | - | FastAPI native SSE pings every 15s automatically; scan heartbeat events every 15s from task |
| Progress state rendering | Browser/Client | - | React useState consumes EventSource events, updates card states |
| Reconnection handling | Browser/Client | API/Backend | Browser sends Last-Event-ID; server queries DB replay + live stream |
| One-scan-at-a-time enforcement | API/Backend | - | Query for active PENDING scan by session_id before creating new one |
| Scan status PARTIAL | API/Backend | Database/Storage | ScanStatus StrEnum extension; String(16) column - no migration needed for enum itself |
| Scan snapshot endpoint | API/Backend | Database/Storage | GET /scans/{scan_id} returns current status + per-source-type state for reconnection |

---

## Standard Stack

### Core (No New Dependencies Required)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `fastapi.sse` | Built into FastAPI 0.136.1 | `EventSourceResponse`, `ServerSentEvent`, native keep-alive pings | Already installed; zero dependency cost |
| `asyncio.Queue` | Python stdlib | In-process message bridge from scan task to SSE generator | No external broker; safe for single-worker Cloud Run |
| `sqlalchemy[asyncio]` | 2.0.49 (installed) | `scan_events` table writes from background task via own session | Already in use |
| `asyncpg` | 0.30.0 (installed) | PostgreSQL JSONB, BIGSERIAL support | Already in use |
| `anyio` | 4.7.0 (dev) | asyncio.create_task for background scan task | Already in pyproject.toml dev group |

### No New Packages Needed

The entire streaming stack (SSE, async background tasks, PostgreSQL event persistence) is covered by existing dependencies. No new `pip install` is required for this phase.

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `fastapi.sse` native | `sse-starlette` (3.4.4 on PyPI) | `sse-starlette` has more configuration knobs (custom ping factories, graceful shutdown) but adds a dependency; FastAPI native is sufficient for this use case and has zero cost |
| `asyncio.Queue` in-process | Redis pub/sub | Redis is necessary only with multiple workers; Cloud Run uses single-worker Uvicorn - adding Redis would be overengineering for demo scale |
| PostgreSQL `scan_events` table | In-memory ring buffer | DB persistence is required by D-11 for durability and OBS-04 replay across reconnects |

**Installation:** No new packages. The stack is already installed.

---

## Package Legitimacy Audit

No new packages are introduced in this phase. All SSE and async background task work uses:
- `fastapi.sse` (built into FastAPI 0.136.1, already a project dependency)
- Python stdlib `asyncio`
- `sqlalchemy[asyncio]` and `asyncpg` (already installed)

**Packages removed due to slopcheck [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

---

## Architecture Patterns

### System Architecture Diagram

```
Browser                     FastAPI (single Uvicorn worker)       PostgreSQL
  |                                    |                               |
  |-- POST /api/v1/scans ------------> |                               |
  |   {repo_url, source_types,         |-- INSERT scans (PENDING) ---> |
  |    depth_preset}                   |<-- scan.id                    |
  |                                    |                               |
  |                                    | asyncio.create_task(          |
  |                                    |   run_scan(scan, queue))      |
  |                                    |         |                     |
  |<-- 202 {scan_id} ----------------- |         | (background)        |
  |                                    |         |                     |
  |-- GET /api/v1/scans/{id}/stream -> |         v                     |
  |   [Last-Event-ID: N (reconnect)]   | async generator reads queue   |
  |                                    |         |                     |
  |                                    |  run_scan():                  |
  |                                    |   for source_type in types:   |
  |                                    |     queue.put(fetching_event) |
  |                                    |     --INSERT scan_events----> |
  |<-- event: source_fetching -------- |     |                         |
  |                                    |     fetch_artifacts()         |
  |                                    |     queue.put(done_event)     |
  |                                    |     --INSERT scan_events----> |
  |<-- event: source_complete -------- |     |                         |
  |                                    |   scan.status = PARTIAL|DONE  |
  |                                    |   --UPDATE scans-----------> |
  |                                    |   queue.put(scan_complete)    |
  |<-- event: scan_complete ---------- |                               |
  |                                    |                               |
  | (reconnect scenario):              |                               |
  |-- GET /scans/{id}/stream --------> |                               |
  |   Last-Event-ID: 4                 |-- SELECT scan_events          |
  |                                    |   WHERE scan_id=X             |
  |                                    |   AND event_id > 4 ---------> |
  |<-- replayed events 5,6,7 --------- |<-- rows                       |
  |<-- live queue events ------------- |                               |
```

### Recommended Project Structure (new files)

```
backend/app/
├── db/models/
│   └── scan_event.py          # New: ScanEvent ORM model
├── db/models/__init__.py       # Add ScanEvent export
├── db/migrations/versions/
│   └── XXXX_phase2_events.py  # New: scan_events table + depth_preset column
├── schemas/
│   └── scan.py                 # Extend: depth preset types, SSE event DTOs, ScanRead.depth_preset
├── services/
│   └── scan_service.py         # Refactor: ingest_artifacts -> run_scan with event emission
├── api/v1/
│   └── scans.py                # Extend: POST returns 202, adds GET stream endpoint

frontend/src/
├── pages/
│   └── onboarding-page.tsx     # Extend: add depth chips, scan progress view (same-page transition)
├── hooks/
│   └── use-scan-stream.ts      # New: EventSource hook with reconnect logic
├── components/onboarding/
│   ├── depth-preset-chips.tsx  # New: Quick/Standard/Deep chip selector
│   └── scan-progress-grid.tsx  # New: source-type cards in waiting/fetching/done/failed states
├── api/
│   └── scans.ts                # Extend: ScanCreate with depth_preset, getScanStatus adapter
```

### Pattern 1: In-Process Scan Task with asyncio.Queue

**What:** The POST /scans endpoint creates a Scan row, registers a per-scan `asyncio.Queue` in a module-level dict keyed by scan_id, then fires `asyncio.create_task`. The SSE endpoint reads from that queue.

**When to use:** Any in-process background work that needs to stream progress to a connected client. Safe because Cloud Run uses a single Uvicorn worker.

```python
# Source: FastAPI docs + SQLAlchemy 2.0 async pattern
# backend/app/services/scan_service.py

import asyncio
from collections.abc import AsyncIterator

# Module-level registry of active scan queues (safe: single Uvicorn worker)
_active_scan_queues: dict[str, asyncio.Queue] = {}

SENTINEL = object()  # signals stream end


def register_scan_queue(scan_id: str) -> asyncio.Queue:
    q: asyncio.Queue = asyncio.Queue(maxsize=50)
    _active_scan_queues[scan_id] = q
    return q


def get_scan_queue(scan_id: str) -> asyncio.Queue | None:
    return _active_scan_queues.get(scan_id)


def deregister_scan_queue(scan_id: str) -> None:
    _active_scan_queues.pop(scan_id, None)


async def run_scan(scan_id: str, repository: Repository, source_types: list[str],
                   depth_preset: str, access_token: str | None) -> None:
    """Background task: fetch artifacts, emit events to queue + persist to DB."""
    from app.db.session import _session_factory  # use module-level factory directly

    queue = get_scan_queue(scan_id)
    limits = _preset_limits(depth_preset)

    async with _session_factory() as db:  # own session, not request-scoped
        try:
            # ... fetch loop with queue.put_nowait(event) + INSERT scan_events
            pass
        finally:
            if queue:
                await queue.put(SENTINEL)
            deregister_scan_queue(scan_id)
```

### Pattern 2: FastAPI Native SSE Endpoint

**What:** Use `response_class=EventSourceResponse` and yield `ServerSentEvent` objects with monotonically increasing `id` fields from `scan_events.event_id`.

**When to use:** Any streaming progress endpoint. The `Last-Event-ID` header is read to support replay.

```python
# Source: [VERIFIED: fastapi.tiangolo.com/tutorial/server-sent-events/]
# backend/app/api/v1/scans.py

from collections.abc import AsyncIterable
from typing import Annotated
from fastapi import Header
from fastapi.sse import EventSourceResponse, ServerSentEvent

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
) -> AsyncIterable[ServerSentEvent]:
    # 1. Replay missed events from PostgreSQL if reconnecting
    if last_event_id is not None:
        async for event in _replay_events(db, scan_id, int(last_event_id)):
            yield event

    # 2. Stream live events from queue (or return if scan already complete)
    queue = get_scan_queue(str(scan_id))
    if queue is None:
        return  # Scan finished; snapshot was already served by caller

    while True:
        item = await queue.get()
        if item is SENTINEL:
            break
        yield ServerSentEvent(
            data=item["payload"],
            event=item["event_type"],
            id=str(item["event_id"]),
        )
```

### Pattern 3: scan_events Table Schema

**What:** Append-only event log per scan. BIGSERIAL event_id provides global ordering. `event_id > last_seen` enables efficient replay.

```python
# Source: [ASSUMED] - standard PostgreSQL event sourcing pattern
# backend/app/db/models/scan_event.py

class ScanEvent(Base):
    __tablename__ = "scan_events"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    # 'id' serves as the SSE event ID for Last-Event-ID replay
    scan_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("scans.id"), nullable=False)
    event_type: Mapped[str] = mapped_column(String(64), nullable=False)
    payload: Mapped[dict] = mapped_column(MutableDict.as_mutable(JSONB), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    # Composite index for efficient replay queries
    __table_args__ = (Index("ix_scan_events_scan_id_id", "scan_id", "id"),)
```

### Pattern 4: ScanStatus PARTIAL Addition

**What:** `ScanStatus` uses `String(16)` (not native PostgreSQL `Enum` type). Adding PARTIAL requires only a Python code change - no `ALTER TYPE ADD VALUE` migration.

```python
# Source: [VERIFIED: backend/app/db/models/scan.py]
class ScanStatus(StrEnum):
    PENDING = "pending"
    COMPLETED = "completed"
    FAILED = "failed"
    PARTIAL = "partial"  # Add this - no migration needed for the String(16) column
```

The Alembic migration for Phase 2 only needs to: (1) add `scan_events` table, (2) add `depth_preset` column to `scans`. The `String(16)` column for `status` already accepts any 16-char string.

### Pattern 5: Depth Preset Limits

**What:** Map preset chips to limit values passed to adapter fetch methods. VCS adapters already accept `limit: int` parameters.

```python
# Source: [VERIFIED: backend/app/vcs/adapter.py, github.py, gitlab.py]
_DEPTH_LIMITS: dict[str, dict[str, int]] = {
    "quick":    {"pull_requests": 20,  "commits": 30},
    "standard": {"pull_requests": 50,  "commits": 75},
    "deep":     {"pull_requests": 100, "commits": 150},
}

def _get_limit(preset: str, source_type: str) -> int:
    return _DEPTH_LIMITS.get(preset, _DEPTH_LIMITS["quick"]).get(source_type, 20)
```

### Pattern 6: Frontend EventSource Hook

**What:** Custom React hook wrapping native `EventSource` with reconnect logic. NOT TanStack Query (pull-based). Uses `useRef` for stable EventSource reference, `useState` for progress state.

```typescript
// Source: [CITED: developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events]
// frontend/src/hooks/use-scan-stream.ts

export function useScanStream(scanId: string | null) {
  const [events, setEvents] = useState<ScanEvent[]>([]);
  const esRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (!scanId) return;

    // EventSource auto-sends Last-Event-ID on reconnect
    // withCredentials required for cookie-based auth cross-origin
    const es = new EventSource(`/api/v1/scans/${scanId}/stream`, {
      withCredentials: true,
    });
    esRef.current = es;

    es.addEventListener("source_fetching", (e) => {
      setEvents(prev => [...prev, JSON.parse(e.data)]);
    });
    es.addEventListener("source_complete", (e) => {
      setEvents(prev => [...prev, JSON.parse(e.data)]);
    });
    es.addEventListener("scan_complete", (e) => {
      setEvents(prev => [...prev, JSON.parse(e.data)]);
      es.close();
    });

    return () => { es.close(); esRef.current = null; };
  }, [scanId]);

  return events;
}
```

### Pattern 7: Snapshot + Reconnect on Page Return

**What:** On mount, check for an active/recent scan via `GET /api/v1/scans/active` (returns current scan for session). If found, open SSE stream with no `Last-Event-ID` for live start, or rely on browser to send `Last-Event-ID` if EventSource was previously connected. For page-return reconnect (D-20), the key insight is that EventSource automatically sends `Last-Event-ID` only if it was previously connected and received events. For a fresh page load, the client must fetch the current scan state and read `lastReceivedEventId` from localStorage to construct the initial reconnect.

### Anti-Patterns to Avoid

- **Sharing a session between background task and request:** Background `run_scan` must create its own `AsyncSession` from `_session_factory()`, not reuse the request-scoped `DbSession`. SQLAlchemy async sessions are not thread-safe or cross-task-safe.
- **Using BackgroundTasks with StreamingResponse:** FastAPI's `BackgroundTasks` runs AFTER the response completes. This works for SSE only if the stream endpoint is separate from the scan trigger. Do NOT attach `run_scan` to the stream endpoint's `BackgroundTasks` - attach it to the POST endpoint instead.
- **Using `asyncio.Queue` with multiple Uvicorn workers:** The in-memory queue approach only works because Cloud Run runs single-worker Uvicorn. Any future horizontal scaling requires Redis pub/sub.
- **Registering the scan queue before `create_task`:** Register the queue in `_active_scan_queues` before calling `asyncio.create_task` to prevent a race where the SSE endpoint opens before the queue exists.
- **Yielding Pydantic models as `data=` when you want raw string fields:** FastAPI native SSE JSON-encodes the `data` field. Pass a `dict` or Pydantic model - not a pre-serialized JSON string - or use `raw_data=` for pre-serialized strings.
- **Assuming PARTIAL needs ALTER TYPE migration:** `ScanStatus` uses `String(16)` not PostgreSQL native Enum. Adding PARTIAL to the StrEnum is sufficient - no `ALTER TYPE ADD VALUE` is needed.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| SSE wire format encoding | Custom `text/event-stream` byte builder | `fastapi.sse.EventSourceResponse` + `ServerSentEvent` | FastAPI handles event framing, JSON encoding, keep-alive pings, Cache-Control headers, X-Accel-Buffering; already installed |
| Reconnection event ID tracking | Custom header parsing | Native `Last-Event-ID` header via `Annotated[str | None, Header()]` | Browser sends this automatically on reconnect; FastAPI extracts it cleanly |
| Keep-alive heartbeat implementation | Custom ping timer | FastAPI native SSE pings every 15s automatically | Built into `EventSourceResponse` - sends `: ping\n\n` comments automatically; scan task still needs to send heartbeat events for frontend stall detection |
| EventSource reconnection | Custom WebSocket or polling fallback | Native browser `EventSource` with `withCredentials: true` | Browser auto-reconnects and auto-sends `Last-Event-ID`; no library needed |
| Async session for background tasks | Passing request session to task | `_session_factory()` context manager directly | Each task must own its session; sharing request sessions causes race conditions |

**Key insight:** SSE is fundamentally simpler than WebSockets for unidirectional server-push. FastAPI 0.136.1 ships everything needed natively. The only custom work is the queue-bridge pattern connecting the background task to the SSE generator.

---

## Common Pitfalls

### Pitfall 1: Race Between Queue Registration and SSE Client Connect

**What goes wrong:** Client opens SSE stream immediately after POST /scans response. If `asyncio.create_task` runs before the queue is registered in `_active_scan_queues`, the SSE endpoint finds `get_scan_queue(scan_id)` returning `None` and returns immediately.

**Why it happens:** `asyncio.create_task` schedules work but doesn't run it until the current coroutine awaits. The POST handler might return before the task registers its queue.

**How to avoid:** Register the queue in `_active_scan_queues` in the POST handler, BEFORE calling `asyncio.create_task`. Pass the queue as a parameter to the task function.

**Warning signs:** SSE stream opens and closes immediately without events; `queue is None` branch hit immediately after scan creation.

### Pitfall 2: Background Task Uses Request-Scoped Session

**What goes wrong:** `run_scan` receives the `DbSession` from the POST endpoint and tries to use it after the request completes. The request session is committed/rolled back and closed when the request ends.

**Why it happens:** SQLAlchemy async sessions are scoped to a single coroutine boundary; using them across task boundaries causes `DetachedInstanceError` or "Session is already closed" errors.

**How to avoid:** `run_scan` must call `async with _session_factory() as db:` to create its own session. Pass `scan_id` (a UUID) to the task, not the `Scan` ORM instance (which becomes detached once its session closes).

**Warning signs:** `DetachedInstanceError`, `MissingGreenlet` from SQLAlchemy, `asyncio.InvalidStateError` on session operations inside background task.

### Pitfall 3: Replay Query Returns Events in Wrong Order

**What goes wrong:** `SELECT * FROM scan_events WHERE scan_id = X AND id > last_seen` returns events out of order under concurrent inserts.

**Why it happens:** Without `ORDER BY id`, PostgreSQL returns rows in heap order, not insertion order.

**How to avoid:** Always `ORDER BY id ASC` on replay queries. Add composite index on `(scan_id, id)` for efficient range scans.

**Warning signs:** Frontend cards jump between states; done events appear before fetching events.

### Pitfall 4: SSE Connection Blocked by CORS for Credentials

**What goes wrong:** Browser refuses to include cookies on the SSE request when `withCredentials: true` is set, or the backend CORS config blocks it.

**Why it happens:** CORS `allow_credentials=True` requires explicit `allow_origins` (not `*`). The Vite dev proxy avoids this in local dev, but staging/production requires correct CORS config.

**How to avoid:** Backend already has `allow_credentials=True` and explicit origins from `Settings.cors_origins`. In dev, the Vite proxy tunnels the SSE request through the same origin. Verify `expose_headers` includes any custom headers needed.

**Warning signs:** Console shows `Access-Control-Allow-Origin` CORS error on the stream URL; cookies not sent with EventSource.

### Pitfall 5: Cloud Run Throttles Long-Lived SSE Connections

**What goes wrong:** Cloud Run's load balancer has a 60-minute request timeout and may buffer streaming responses.

**Why it happens:** Cloud Run uses HTTP/2 by default. Some proxy layers buffer responses despite `X-Accel-Buffering: no` header.

**How to avoid:** FastAPI native SSE sets `X-Accel-Buffering: no` automatically. Heartbeat events every 15s (D-12) keep the connection active. Keep scans fast enough (demo scale: ~150 artifacts) that total scan time is well under timeout. `STATE.md` notes this needs production testing.

**Warning signs:** SSE connection drops after a fixed interval (60s, 5min); no events arrive after initial connection.

### Pitfall 6: One-Scan Enforcement Missed on Retry Path

**What goes wrong:** D-18 (one active scan per session) breaks when user clicks Retry Failed - creates a second scan row even though a PARTIAL scan exists.

**Why it happens:** Retry failed should re-run failed source types on the EXISTING scan, not create a new Scan row.

**How to avoid:** The "retry failed" path calls a distinct endpoint or action that updates the existing scan's source types and re-runs only failed types. It does NOT call `POST /scans` again. The active-scan check on `POST /scans` blocks new scans while any PENDING/RUNNING scan exists for the session.

**Warning signs:** Multiple scan rows with the same repository_id and overlapping time windows; PARTIAL scans never transition to COMPLETED.

---

## Code Examples

### Verified SSE Endpoint Pattern

```python
# Source: [VERIFIED: fastapi.tiangolo.com/tutorial/server-sent-events/]
from collections.abc import AsyncIterable
from typing import Annotated
from fastapi import Header
from fastapi.sse import EventSourceResponse, ServerSentEvent

@router.get("/{scan_id}/stream", response_class=EventSourceResponse)
async def stream_scan_events(
    scan_id: uuid.UUID,
    db: DbSession,
    browser_session: BrowserSessionDep,
    last_event_id: Annotated[str | None, Header()] = None,
) -> AsyncIterable[ServerSentEvent]:
    # Replay persisted events if reconnecting
    if last_event_id is not None:
        missed = await _load_missed_events(db, scan_id, int(last_event_id))
        for row in missed:
            yield ServerSentEvent(
                data=row.payload,
                event=row.event_type,
                id=str(row.id),
            )

    # Stream from in-memory queue
    queue = get_scan_queue(str(scan_id))
    if queue is None:
        return  # scan already finished; summary was loaded via REST

    while True:
        item = await queue.get()
        if item is SENTINEL:
            break
        yield ServerSentEvent(
            data=item.payload,
            event=item.event_type,
            id=str(item.db_id),
        )
```

### Background Task Session Pattern

```python
# Source: [VERIFIED: docs.sqlalchemy.org/en/20/orm/extensions/asyncio.html]
# Each asyncio.create_task gets its own AsyncSession from the module-level factory

from app.db.session import _session_factory  # module-level async_sessionmaker

async def run_scan(
    scan_id: str,
    repository_id: str,
    source_types: list[str],
    depth_preset: str,
    access_token: str | None,
    queue: asyncio.Queue,
) -> None:
    async with _session_factory() as db:
        try:
            scan = await db.get(Scan, uuid.UUID(scan_id))
            # ... fetch loop
            await db.commit()
        except Exception:
            await db.rollback()
            raise
        finally:
            await queue.put(SENTINEL)
```

### POST /scans Refactored for Async Task

```python
# Source: [ASSUMED] - pattern derived from FastAPI docs + project conventions
@router.post("", response_model=ScanRead, status_code=202)
async def create_scan_endpoint(body: ScanCreate, db: DbSession,
                                browser_session: BrowserSessionDep) -> ScanRead:
    # Check for existing active scan (D-18)
    existing = await scan_service.get_active_scan(db, browser_session.id)
    if existing:
        raise HTTPException(status_code=409, detail="A scan is already in progress")

    scan = await scan_service.create_scan(db, repository.id, body.source_types, body.depth_preset)
    await db.commit()  # commit before firing task so task can load from DB

    # Register queue BEFORE create_task to avoid race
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

### Alembic Migration for scan_events Table

```python
# Source: [ASSUMED] - follows Phase 1 migration pattern in 193d74b1df83_phase1_foundation.py
def upgrade() -> None:
    op.add_column("scans", sa.Column("depth_preset", sa.String(16), nullable=True))

    op.create_table(
        "scan_events",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("scan_id", sa.UUID(), sa.ForeignKey("scans.id"), nullable=False),
        sa.Column("event_type", sa.String(64), nullable=False),
        sa.Column("payload", postgresql.JSONB(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True),
                  server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False),
    )
    op.create_index("ix_scan_events_scan_id_id", "scan_events", ["scan_id", "id"])
```

Note: `ScanStatus.PARTIAL` does NOT require an Alembic migration because `status` is `String(16)`, not a native PostgreSQL Enum type. [VERIFIED: backend/app/db/models/scan.py]

### Frontend Depth Preset Chips

```typescript
// Source: [ASSUMED] - follows existing ToggleCard pattern + design system chips spec
// frontend/src/components/onboarding/depth-preset-chips.tsx

type DepthPreset = "quick" | "standard" | "deep";

const PRESETS: { id: DepthPreset; label: string; hint: string }[] = [
  { id: "quick",    label: "Quick",    hint: "~20 PRs, ~30 commits" },
  { id: "standard", label: "Standard", hint: "~50 PRs, ~75 commits" },
  { id: "deep",     label: "Deep",     hint: "~100 PRs, ~150 commits" },
];

export function DepthPresetChips({ value, onChange }: {
  value: DepthPreset;
  onChange: (v: DepthPreset) => void;
}) {
  return (
    <div className="flex gap-2">
      {PRESETS.map((p) => (
        <button
          key={p.id}
          onClick={() => onChange(p.id)}
          className={cn(
            "chip rounded-sm px-3 py-1.5 font-utility text-[13px] tracking-[0.08em]",
            value === p.id ? "bg-brand text-white" : "bg-surface-2 text-ink-soft"
          )}
        >
          {p.label}
          <span className="ml-1.5 text-[11px] opacity-70">{p.hint}</span>
        </button>
      ))}
    </div>
  );
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `sse-starlette` (third-party) | `fastapi.sse` native (`EventSourceResponse`, `ServerSentEvent`) | FastAPI 0.135.0 (May 2025) | No extra dependency; Pydantic serialization on Rust side for throughput |
| WebSockets for progress | SSE for unidirectional server-push progress | Always preferred for unidirectional | Simpler; automatic browser reconnect; works over HTTP/1.1 and HTTP/2; no handshake protocol |
| `BackgroundTasks` for long-running scan | `asyncio.create_task` | - | `BackgroundTasks` runs after response completes; `create_task` runs concurrently with the SSE stream endpoint |
| Native PG `Enum` type for status | `String(16)` column with Python `StrEnum` | Phase 1 decision (JSON compat for SQLite tests) | Adding PARTIAL requires only Python code change, no `ALTER TYPE ADD VALUE` migration |

**Deprecated/outdated:**
- `sse-starlette`: Still maintained (v3.4.4), but superseded by FastAPI native SSE for this project's use case.
- `StreamingResponse` with manual SSE formatting: Use `EventSourceResponse` + `ServerSentEvent` instead.

---

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `_session_factory` is importable from `app.db.session` by background task code | Code Examples | If private, expose via a `get_session_factory()` function - low risk |
| A2 | Cloud Run's 60-minute request timeout is sufficient for all scan depths | Architecture Patterns | Deep scans on large repos could time out; mitigated by demo-scale caps (D-03) |
| A3 | Alembic migration for `depth_preset` can be nullable (existing scans have no preset) | Code Examples | If NOT NULL is required, need a default value in the migration |
| A4 | The `artifacts_expected` count in SSE events (D-10) comes from calling `get_artifact_counts()` at scan start | Standard Stack | If probe doesn't run at scan start, expected counts are unavailable; alternative: pass estimated counts from Phase 1's `/repos/{id}/counts` response |
| A5 | Frontend stores last received event_id in component state (not localStorage) for reconnect | Code Examples | If page is fully unloaded, component state is lost; localStorage needed for true page-reload reconnect (D-20) |
| A6 | Retry failed types (D-07) updates the existing Scan row's source_types rather than creating a new Scan | Architecture Patterns | Creating a new Scan row would break the one-scan-at-a-time invariant and complicate history |

---

## Open Questions

1. **Where does `artifacts_expected` come from for the SSE event payload (D-10)?**
   - What we know: Phase 1's `GET /repos/{id}/counts` already fetches estimates from `get_artifact_counts()`. The onboarding page calls this after scan creation.
   - What's unclear: The SSE background task needs these counts at scan start to include `artifacts_expected` in `source_fetching` events. The task needs to call `get_artifact_counts()` itself OR receive the counts as parameters from the POST handler.
   - Recommendation: Call `get_artifact_counts()` at the start of `run_scan()` before the fetch loop. This adds one extra API call per source type but gives the task the expected counts without coupling to the request.

2. **How is `active scan` defined for D-18 enforcement?**
   - What we know: `ScanStatus.PENDING` is set at creation. The task transitions to COMPLETED/PARTIAL/FAILED.
   - What's unclear: Is "active" = PENDING status? Or should there be a RUNNING state? How does the app detect a scan that was in-flight when the process crashed (stale PENDING)?
   - Recommendation: Add `RUNNING` as an intermediate status set when `run_scan()` begins. On startup, migrate stale PENDING/RUNNING scans to FAILED. This prevents zombie "active" scans blocking new ones after a process restart.

3. **EventSource and cookie auth cross-origin in development vs production?**
   - What we know: `EventSource` with `withCredentials: true` requires explicit CORS origins. In local dev, Vite proxies all `/api/*` requests to avoid CORS entirely.
   - What's unclear: Does the SSE endpoint need special Vite proxy handling (streaming responses can be buffered by some proxy implementations)?
   - Recommendation: Verify Vite's `proxy` config passes SSE responses through without buffering. Add `changeOrigin: true` and check if `selfHandleResponse: true` is needed for streaming.

4. **localStorage vs component state for Last-Event-ID persistence (D-20)?**
   - What we know: Native `EventSource` sends `Last-Event-ID` automatically only if it previously received events in the same session. A full page reload loses this.
   - What's unclear: D-20 says "auto-reconnect on page return" - does this mean tab switch (state preserved) or full reload (state lost)?
   - Recommendation: Persist `lastEventId` and `scanId` to `sessionStorage` (not localStorage) on each event. On page mount, check sessionStorage for an in-progress scan, then open EventSource with the stored scan_id (server handles replay from DB using Last-Event-ID).

---

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| FastAPI native SSE (`fastapi.sse`) | OBS-01, OBS-04 | Yes | 0.136.1 (confirmed in .venv) | - |
| `asyncio` (stdlib) | Background task queue | Yes | Python 3.13 stdlib | - |
| `asyncpg` + `sqlalchemy[asyncio]` | scan_events table | Yes | asyncpg 0.30.0, SQLAlchemy 2.0.49 | - |
| PostgreSQL JSONB | event payload storage | Yes | Postgres (Cloud SQL in prod; Compose locally) | SQLite with JSON col for tests |
| `EventSource` browser API | Frontend SSE consumption | Yes | All modern browsers; HTTP/1.1 or HTTP/2 | - |
| `anyio` | Background task + test fixtures | Yes | 4.7.0 (dev group) | - |

**Missing dependencies with no fallback:** none

**Missing dependencies with fallback:** none - all required packages are already installed.

---

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | yes - SSE must be session-gated | Existing `BrowserSessionDep` cookie check on SSE endpoint |
| V3 Session Management | yes - scan_id must belong to requesting session | Validate scan.repository.session_id == browser_session.id before streaming |
| V4 Access Control | yes - user can only stream their own scans | Session ownership check on GET /scans/{scan_id}/stream |
| V5 Input Validation | yes - depth_preset must be one of three valid values | Literal type in Pydantic: `depth_preset: Literal["quick", "standard", "deep"]` |
| V6 Cryptography | no | Not applicable |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Scan ID enumeration (user accesses another user's stream) | Information Disclosure | Validate `scan.repository.session_id == browser_session.id` before streaming; return 404 not 403 to avoid confirming existence |
| SSE connection flooding (open many streams per client) | Denial of Service | One-active-scan enforcement (D-18) limits queue registrations; HTTP/2 per-client stream limits |
| Arbitrary depth injection bypassing preset caps | Tampering | `depth_preset: Literal["quick", "standard", "deep"]` validated by Pydantic; no raw limit parameter exposed |

---

## Sources

### Primary (HIGH confidence)
- FastAPI 0.136.1 `fastapi/sse.py` - inspected directly in `.venv/lib/python3.13/site-packages/fastapi/sse.py`; confirmed `EventSourceResponse`, `ServerSentEvent`, `_PING_INTERVAL = 15.0`, `KEEPALIVE_COMMENT`
- [FastAPI SSE docs](https://fastapi.tiangolo.com/tutorial/server-sent-events/) - official docs for `EventSourceResponse`, `ServerSentEvent`, `Last-Event-ID` header pattern
- [MDN EventSource API](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events) - browser EventSource construction, auto-reconnect, withCredentials, custom event listeners
- [SQLAlchemy 2.0 asyncio docs](https://docs.sqlalchemy.org/en/20/orm/extensions/asyncio.html) - `async_sessionmaker` usage for background tasks, per-task session isolation
- `backend/app/vcs/github.py` and `backend/app/vcs/gitlab.py` - verified `limit` parameter exists on `fetch_pull_requests` and `fetch_commits`
- `backend/app/db/models/scan.py` - verified `status` is `String(16)` not native PG Enum; no `ALTER TYPE` migration needed for PARTIAL
- `docker-bake.hcl` line 76 - verified single Uvicorn worker (no `--workers` flag); asyncio.Queue in-memory approach is safe

### Secondary (MEDIUM confidence)
- [FastAPI Background Tasks docs](https://fastapi.tiangolo.com/tutorial/background-tasks/) - `BackgroundTasks` runs after response completes; `asyncio.create_task` for concurrent work
- [DEV.to FastAPI + SSE + Background Tasks](https://dev.to/zachary62/build-an-llm-web-app-in-python-from-scratch-part-4-fastapi-background-tasks-sse-21g4) - asyncio.Queue as SSE bridge pattern; per-job queue registry

### Tertiary (LOW confidence)
- PostgreSQL event store schema patterns (scan_events schema design with BIGSERIAL + JSONB) - based on widely documented event sourcing patterns, not project-specific verification

---

## Metadata

**Confidence breakdown:**
- Standard Stack: HIGH - FastAPI SSE is confirmed in installed version; no new packages needed
- Architecture: HIGH - asyncio.Queue + PostgreSQL dual-write is well-documented; single-worker deployment confirmed in docker-bake.hcl
- Pitfalls: HIGH - session isolation, race conditions, and CORS issues verified against SQLAlchemy docs and FastAPI source
- Migration pattern: HIGH - ScanStatus uses String(16) confirmed by reading scan.py directly; no ALTER TYPE needed

**Research date:** 2026-05-16
**Valid until:** 2026-06-15 (FastAPI 0.136.x SSE API is stable; expires if FastAPI 0.137+ changes SSE interface)
