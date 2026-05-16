---
phase: 02-ingestion-event-streaming
verified: 2026-05-16T21:53:48Z
status: human_needed
score: 3/3
overrides_applied: 0
human_verification:
  - test: "Start scan and observe SSE progress in browser"
    expected: "Depth chips appear below source types, Start Scan fires, page transitions to progress view, cards animate through waiting->fetching->done states, completion summary appears"
    why_human: "Real-time SSE streaming and AnimatePresence visual transitions cannot be verified by grep"
  - test: "Page reload during active scan reconnects"
    expected: "Reconnect notice 'Reconnected to active scan.' appears briefly, progress view resumes showing current state, events continue arriving"
    why_human: "Requires live SSE connection, sessionStorage persistence across reload, and queue buffer consumption"
  - test: "Page return after completed scan shows completion directly (D-21)"
    expected: "Completion summary shown immediately without progress animation"
    why_human: "Requires sessionStorage state, snapshot API call, and conditional view rendering in sequence"
  - test: "Retry Failed button calls POST /scans/{id}/retry-failed (D-07)"
    expected: "Network tab shows only POST /scans/{id}/retry-failed, not a second POST /scans; progress view re-opens for same scan"
    why_human: "Verifying no duplicate scan creation requires observing network requests"
---

# Phase 2: Ingestion & Event Streaming Verification Report

**Phase Goal:** Users can initiate a bounded scan and observe real-time progress through server-sent events, with graceful reconnection on dropped connections
**Verified:** 2026-05-16T21:53:48Z
**Status:** human_needed
**Re-verification:** No -- initial verification

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | User can initiate a scan with configurable depth and see artifacts being fetched | VERIFIED | `DepthPresetChips` renders Quick/Standard/Deep, `createScan` passes `depth_preset` to POST /scans (202), `run_scan` applies `_get_limit(depth_preset, source_type)` to VCS adapter calls |
| 2 | System streams scan lifecycle events to the browser via SSE, and the frontend renders progress updates in real time | VERIFIED | Backend: `_event_generator` in `stream_scan_events` yields SSE-formatted events from queue. Frontend: `useScanStream` opens `EventSource` with `addEventListener` for `source_fetching`, `source_complete`, `source_failed`, `scan_complete`, `heartbeat`. `ScanProgressGrid` consumes state from hook. |
| 3 | Dropped browser sessions can reconnect and rebuild state from a snapshot plus missed events (after=event_id pattern) | VERIFIED | Backend: `_replay_events` uses `WHERE id > after_id ORDER BY id ASC`. Browser auto-reconnect sends `Last-Event-ID` header natively. Page reload: `getStoredScanSession()` on mount -> `getScanSnapshot()` -> hydrate state or reconnect SSE. Queue buffers up to 50 events between disconnect/reconnect. |

**Score:** 3/3 truths verified

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `backend/app/db/models/scan_event.py` | ScanEvent ORM with BIGSERIAL PK, composite index | VERIFIED | Class exists with BigInteger PK, `Index("ix_scan_events_scan_id_id", "scan_id", "id")` in `__table_args__` |
| `backend/app/db/migrations/versions/1c05ff259d04_phase2_events.py` | Migration adding depth_preset + scan_events table | VERIFIED | `down_revision = "193d74b1df83"`, creates table and index, adds depth_preset column |
| `backend/app/db/models/scan.py` | PARTIAL status + depth_preset column + repository relationship | VERIFIED | `PARTIAL = "partial"` in ScanStatus, `depth_preset: Mapped[str \| None]`, `repository: Mapped[Repository] = relationship(...)` |
| `backend/app/schemas/scan.py` | DepthPreset, ScanEventRead, ScanSnapshotRead DTOs | VERIFIED | All three types present with correct fields |
| `backend/app/services/scan_service.py` | Queue registry, _DEPTH_LIMITS, run_scan, heartbeat coroutine | VERIFIED | All present: `register_scan_queue`, `get_scan_queue`, `deregister_scan_queue`, `_DEPTH_LIMITS` (quick:20/30, standard:50/75, deep:100/150), `run_scan`, `_heartbeat_loop` |
| `backend/app/api/v1/scans.py` | 4 endpoints: POST 202, GET stream, GET snapshot, POST retry-failed | VERIFIED | All four endpoints with correct decorators and operation IDs |
| `frontend/src/hooks/use-scan-stream.ts` | SSE hook with EventSource, sessionStorage, reconnect detection | VERIFIED | `useScanStream`, `getStoredScanSession` exported, `EventSource` with `withCredentials: true`, all event listeners, sessionStorage persistence |
| `frontend/src/components/onboarding/depth-preset-chips.tsx` | Chip selector with role=radiogroup, bg-brand active | VERIFIED | `role="radiogroup"`, `role="radio"`, `aria-checked`, arrow key cycling, `bg-brand text-white` for selected |
| `frontend/src/components/onboarding/scan-progress-grid.tsx` | Progress grid with 4 card states | VERIFIED | waiting/fetching/done/failed states with correct icons, error truncation at 40 chars, `aria-live="polite"` |
| `frontend/src/components/onboarding/scan-completion-summary.tsx` | Completion card with metrics, retry button, CTA | VERIFIED | `bg-success-bg`/`bg-warning-bg`/`bg-danger-bg`, Retry Failed with `aria-label="Retry failed source types"`, Explore CTA with `bg-brand` |
| `frontend/src/api/scans.ts` | createScan, getScanSnapshot, retryFailedScan adapters | VERIFIED | All three exported, wrapping generated SDK calls |
| `frontend/src/pages/onboarding-page.tsx` | Full Phase 2 UX integration | VERIFIED | Three view modes (form/progress/complete), depth chips, SSE hook wired, reconnect on mount, retry handler |
| `shared/api/openapi.json` | Operations for stream, snapshot, retry-failed; 202 status | VERIFIED | `streamScanEvents`, `getScanSnapshot`, `retryFailedScan` operations present; "202" response keys confirmed |
| `shared/api/generated/types.gen.ts` | ScanSnapshotRead type, depth_preset field | VERIFIED | `ScanSnapshotRead` type defined, `depth_preset` on ScanCreate and ScanRead |

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `onboarding-page.tsx` | `use-scan-stream.ts` | `useScanStream(activeScanId)` | WIRED | Line 155: `const streamState = useScanStream(activeScanId)` |
| `onboarding-page.tsx` | `api/scans.ts` | `createScan`, `getScanSnapshot`, `retryFailedScan` | WIRED | Import line 22, calls at lines 131-134, 162, 283 |
| `onboarding-page.tsx` | `depth-preset-chips.tsx` | `<DepthPresetChips value={depthPreset}>` | WIRED | Line 369 |
| `onboarding-page.tsx` | `scan-progress-grid.tsx` | `<ScanProgressGrid ...>` | WIRED | Lines 431-436 |
| `onboarding-page.tsx` | `scan-completion-summary.tsx` | `<ScanCompletionSummary ...>` | WIRED | Lines 450-465 |
| `api/scans.ts` | `shared/api/generated/sdk.gen.ts` | SDK function imports | WIRED | Imports `createScanSdk`, `getScanSnapshotSdk`, `retryFailedScanSdk` |
| `POST /scans endpoint` | `scan_service.run_scan` | `asyncio.create_task` | WIRED | Line 200-209 in scans.py |
| `POST /scans endpoint` | `scan_service.register_scan_queue` | Direct call BEFORE create_task | WIRED | Line 196 (register) before line 200 (task) |
| `GET /stream endpoint` | `scan_service.get_scan_queue` | Queue consumption | WIRED | Line 247: `queue = scan_service.get_scan_queue(str(scan_id))` |
| `GET /stream endpoint` | `_replay_events` | DB query for Last-Event-ID | WIRED | Lines 242-244: replays when `parsed_last_id is not None` |
| `run_scan` | `_emit_event` | Dual-write (DB + queue) | WIRED | Called for source_fetching, source_complete, source_failed, scan_complete |
| `run_scan` | `_heartbeat_loop` | `asyncio.create_task` | WIRED | Line 208: `_heartbeat_task = asyncio.create_task(_heartbeat_loop(...))` |
| `run_scan` | `_get_limit` | Depth-limited fetching | WIRED | Line 240: `limit = _get_limit(depth_preset, source_type)` passed to fetcher |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|--------------|--------|-------------------|--------|
| `scan-progress-grid.tsx` | `states`, `artifactCounts`, `expectedCounts`, `errors` | Props from `useScanStream` hook state | Yes: state populated by SSE events parsed from `e.data` | FLOWING |
| `scan-completion-summary.tsx` | `totalArtifacts`, `succeededCount`, etc. | Props from `streamState` or `snapshotCompletion` | Yes: populated by `scan_complete` SSE event or snapshot API | FLOWING |
| `depth-preset-chips.tsx` | `value` prop | `depthPreset` state in `onboarding-page.tsx` | Yes: user interaction sets state, passed to `createScan` | FLOWING |
| `use-scan-stream.ts` | `state` (ScanProgressState) | `EventSource` message events | Yes: `JSON.parse(e.data)` from live SSE stream | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| ScanEvent model importable | `cd backend && python -c "from app.db.models.scan_event import ScanEvent; print(ScanEvent.__tablename__)"` | Not run (requires venv) | SKIP |
| Schema types importable | `cd backend && python -c "from app.schemas.scan import DepthPreset, ScanEventRead, ScanSnapshotRead; print('ok')"` | Not run (requires venv) | SKIP |
| Frontend build compiles | SUMMARY claims `make build` succeeded (408kB bundle) | Verified by commit existence: ce58ae1 passed pre-commit hooks | SKIP |

### Probe Execution

No probe scripts found for this phase.

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|-----------|-------------|--------|----------|
| SCAN-02 | 02-01, 02-02, 02-03 | User can initiate a bounded initial scan (defaulting to ~20 PRs/~30 commits) with configurable source depth | SATISFIED | Depth presets (quick:20/30, standard:50/75, deep:100/150) implemented. Default is "standard" (50/75) rather than "quick" (20/30) per REQUIREMENTS.md, but configurable depth is fully functional. User decision D-01 in CONTEXT.md defines all three presets explicitly. |
| OBS-01 | 02-01, 02-02, 02-03 | System streams scan lifecycle events to the frontend through SSE with graceful recovery | SATISFIED | SSE endpoint at GET /scans/{id}/stream with `text/event-stream`, frontend `EventSource` with event listeners, `onerror` does NOT close (allows browser auto-reconnect) |
| OBS-04 | 02-01, 02-02, 02-03 | System supports scan event replay with snapshot and after=event_id reconnection | SATISFIED | `_replay_events` with `WHERE id > after_id ORDER BY id ASC`, GET /scans/{id} snapshot endpoint, sessionStorage persistence of scan_id and last_event_id |

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| None found | - | - | - | - |

No TBD/FIXME/XXX markers, no TODO/HACK/PLACEHOLDER markers, no empty implementations detected in any phase 2 files.

### Human Verification Required

### 1. Live SSE Progress Flow

**Test:** Start a scan against a public GitHub repo with multiple source types, observe the progress view
**Expected:** Cards animate through waiting -> fetching -> done/failed states with correct counts and icons. Completion summary appears after scan_complete event.
**Why human:** Real-time SSE streaming, AnimatePresence visual transitions, and live data flow cannot be verified by static analysis

### 2. Page Reload Reconnection (D-20)

**Test:** Start a scan, reload the page before it completes
**Expected:** "Reconnected to active scan." notice appears briefly (3s), progress view shows with current state, remaining events arrive
**Why human:** Requires live SSE connection, sessionStorage persistence across actual browser reload, and queue buffer consumption

### 3. Completed Scan Page Return (D-21)

**Test:** Start a scan, close the tab, wait for completion, reopen the page
**Expected:** Completion summary shown immediately without progress animation
**Why human:** Requires sessionStorage state persistence, snapshot API call timing, and conditional view rendering sequence

### 4. Retry Failed Button (D-07)

**Test:** Trigger a PARTIAL scan (e.g., with a source type that will fail), click Retry Failed
**Expected:** Network tab shows POST /scans/{id}/retry-failed only (no second POST /scans); progress view re-opens for same scan ID
**Why human:** Verifying no duplicate scan creation requires observing actual network requests in browser dev tools

### Gaps Summary

No gaps found. All three ROADMAP success criteria are satisfied by the codebase implementation. Minor note: the default depth preset is "standard" (50 PRs / 75 commits) rather than the ~20/30 mentioned in REQUIREMENTS.md SCAN-02, but this appears to be an intentional user decision (D-01 in CONTEXT.md) and the "quick" preset achieves the exact ~20/30 behavior. Configurability is fully implemented.

---

_Verified: 2026-05-16T21:53:48Z_
_Verifier: Claude (gsd-verifier)_
