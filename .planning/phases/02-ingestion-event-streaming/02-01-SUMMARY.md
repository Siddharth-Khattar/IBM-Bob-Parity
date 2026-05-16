---
phase: 02-ingestion-event-streaming
plan: "01"
subsystem: api
tags: [sse, asyncio, postgresql, sqlalchemy, pydantic, background-tasks]

# Dependency graph
requires:
  - phase: 01-foundation-authorization
    provides: Scan/SourceArtifact ORM models, VCS adapters with limit params, session factory
provides:
  - ScanEvent append-only table for SSE event replay (BIGSERIAL id)
  - ScanStatus.PARTIAL enum value for partial scan completion
  - depth_preset column on scans table (quick/standard/deep)
  - DepthPreset Literal type, ScanEventRead and ScanSnapshotRead DTOs
  - run_scan background task with per-source-type event emission
  - Queue registry (register/get/deregister) for SSE bridging
  - _SENTINEL object for stream-end signaling
  - Heartbeat coroutine emitting events every 15s
affects: [02-02-PLAN, 02-03-PLAN]

# Tech tracking
tech-stack:
  added: []
  patterns: [asyncio.Queue per-scan registry, dual-write event persistence, background task with own session, heartbeat coroutine with stop_event]

key-files:
  created:
    - backend/app/db/models/scan_event.py
    - backend/app/db/migrations/versions/1c05ff259d04_phase2_events.py
  modified:
    - backend/app/db/models/scan.py
    - backend/app/db/models/__init__.py
    - backend/app/schemas/scan.py
    - backend/app/schemas/__init__.py
    - backend/app/services/scan_service.py
    - shared/api/openapi.json
    - shared/api/generated/types.gen.ts
    - shared/api/generated/schemas.gen.ts

key-decisions:
  - "Migration uses sa.JSON() instead of postgresql.JSONB() for SQLite test compatibility (ORM model retains JSONB for production)"
  - "Legacy ingest_artifacts kept intact until Plan 02-02 removes the synchronous call path"

patterns-established:
  - "Queue registry pattern: module-level dict keyed by scan_id, register before create_task"
  - "Dual-write event emission: flush to DB for BIGSERIAL id, then put_nowait to queue"
  - "Background task session ownership: import _session_factory inside function, open own context"
  - "Heartbeat coroutine: asyncio.Event-guarded loop with explicit cancel in finally"

requirements-completed: [SCAN-02, OBS-01, OBS-04]

# Metrics
duration: 5min
completed: 2026-05-16
---

# Phase 2 Plan 01: Scan Event Model, Schema Extensions, and Background Run Task Summary

**Append-only scan_events table with BIGSERIAL replay support, depth preset limits, and event-emitting run_scan background task with heartbeat coroutine**

## Performance

- **Duration:** 5 min
- **Started:** 2026-05-16T21:22:48Z
- **Completed:** 2026-05-16T21:28:14Z
- **Tasks:** 3
- **Files modified:** 10

## Accomplishments
- ScanEvent ORM model with BIGSERIAL PK and composite index for efficient replay queries
- DepthPreset Literal type + ScanEventRead/ScanSnapshotRead DTOs for full SSE contract
- run_scan background task with depth-limited fetching, dual-write event emission, heartbeat coroutine, and COMPLETED/PARTIAL/FAILED status determination

## Task Commits

Each task was committed atomically:

1. **Task 1: ScanEvent ORM model and Alembic migration** - `fb9da72` (feat)
2. **Task 2: Extend scan schemas with depth preset and SSE event DTOs** - `a709780` (feat)
3. **Task 3: Refactor scan_service with queue registry, depth limits, and run_scan** - `fc65979` (feat)

## Files Created/Modified
- `backend/app/db/models/scan_event.py` - ScanEvent ORM with BIGSERIAL PK, composite index
- `backend/app/db/migrations/versions/1c05ff259d04_phase2_events.py` - Adds depth_preset column and scan_events table
- `backend/app/db/models/scan.py` - Added PARTIAL status and depth_preset column
- `backend/app/db/models/__init__.py` - Registers ScanEvent for Alembic discovery
- `backend/app/schemas/scan.py` - DepthPreset, ScanEventRead, ScanSnapshotRead DTOs
- `backend/app/schemas/__init__.py` - Exports new schema types
- `backend/app/services/scan_service.py` - Queue registry, depth limits, run_scan, heartbeat
- `shared/api/openapi.json` - Regenerated with depth_preset and completed_at fields
- `shared/api/generated/types.gen.ts` - TypeScript types for new schema fields
- `shared/api/generated/schemas.gen.ts` - Zod schemas for new fields

## Decisions Made
- Used sa.JSON() in migration (not postgresql.JSONB()) since tests run on SQLite; the ORM model retains JSONB for production PostgreSQL features
- Kept legacy ingest_artifacts function intact for backward compatibility; Plan 02-02 will remove the synchronous call path

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Migration uses sa.JSON() instead of postgresql.JSONB()**
- **Found during:** Task 1 (ScanEvent ORM model and Alembic migration)
- **Issue:** Tests use SQLite via Alembic migrations; JSONB type is not supported by SQLite dialect and caused CompileError during test setup
- **Fix:** Changed migration payload column from postgresql.JSONB() to sa.JSON(), which SQLite understands. The ORM model retains JSONB for production correctness.
- **Files modified:** backend/app/db/migrations/versions/1c05ff259d04_phase2_events.py
- **Verification:** All 42 backend tests pass; Alembic history chains correctly
- **Committed in:** fb9da72 (Task 1 commit)

---

**Total deviations:** 1 auto-fixed (1 bug)
**Impact on plan:** Necessary for test infrastructure compatibility. No scope creep.

## Issues Encountered
None beyond the JSONB/SQLite compatibility issue (handled as deviation above).

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Plan 02-02 can now refactor POST /scans to return 202, call register_scan_queue + asyncio.create_task(run_scan)
- Plan 02-02 can add GET /scans/{id}/stream SSE endpoint consuming from the queue registry
- All DTOs for the SSE wire format are ready (ScanEventRead, ScanSnapshotRead)

---
*Phase: 02-ingestion-event-streaming*
*Completed: 2026-05-16*
