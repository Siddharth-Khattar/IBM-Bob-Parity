---
phase: 2
plan: "02-02"
subsystem: backend-api
tags: [sse, streaming, async, scan-api, reconnection, retry]
dependency_graph:
  requires: [02-01]
  provides: [streaming-endpoints, snapshot-api, retry-api, openapi-contract]
  affects: [frontend-scan-hooks, frontend-api-adapters]
tech_stack:
  added: []
  patterns: [asyncio-queue-sse-bridge, session-ownership-join, event-log-replay, manual-sse-formatting]
key_files:
  created: []
  modified:
    - backend/app/api/v1/scans.py
    - backend/app/db/models/scan.py
    - shared/api/openapi.json
    - shared/api/generated/types.gen.ts
    - shared/api/generated/sdk.gen.ts
    - shared/api/generated/schemas.gen.ts
    - shared/api/generated/index.ts
decisions:
  - StreamingResponse with manual SSE formatting used instead of EventSourceResponse (Pyright type-compatibility with generator return)
  - Tasks 1 and 2 committed atomically because pre-commit hook enforces gen-api-check freshness
metrics:
  duration: "4.5 min"
  completed: "2026-05-16T21:36:13Z"
---

# Phase 2 Plan 02: SSE Streaming Endpoint, Snapshot API, Retry Endpoint, and POST /scans Async Refactor Summary

**One-liner:** Async POST /scans returning 202 with background task, SSE stream endpoint with Last-Event-ID replay, snapshot endpoint for reconnect state reconstruction, and retry-failed endpoint for PARTIAL scans.

## What Was Built

- **POST /scans** refactored from synchronous blocking (200) to async fire-and-forget (202). Creates scan row, commits, registers queue, fires `asyncio.create_task(run_scan)`.
- **GET /scans/{id}/stream** SSE endpoint streaming live events from per-scan asyncio.Queue, with `Last-Event-ID` header replay from persisted scan_events table. Validates non-integer Last-Event-ID with 422.
- **GET /scans/{id}** snapshot endpoint reconstructing `source_type_states`, `artifact_counts`, `expected_counts`, and `last_event_id` by replaying persisted events.
- **POST /scans/{id}/retry-failed** retries only failed source types on PARTIAL scans. Derives retry list from `source_failed` events in the immutable event log, resets scan status to PENDING, fires new background task.
- **Scan.repository relationship** added to Scan ORM model for efficient join queries in ownership verification.
- **OpenAPI contract** regenerated with all four endpoints, 202 status codes, ScanSnapshotRead schema, and depth_preset fields.
- **TypeScript SDK** regenerated with `getScanSnapshot`, `retryFailedScan`, `streamScanEvents` operations and `ScanSnapshotRead` type.

## Security Implementation

- `_get_scan_or_404` performs session ownership via JOIN (Scan -> Repository -> session_id), returning 404 for both missing and unauthorized to avoid confirming scan existence.
- All four endpoints use this guard: no scan enumeration possible.
- Last-Event-ID injection handled with try/except ValueError returning 422.
- D-18 one-active-scan enforcement via `_get_active_scan` check in POST handler (409 on duplicate).

## Commits

| Task | Commit | Description |
|------|--------|-------------|
| 1+2 | 96b42bb | feat(02-02): async POST /scans, SSE stream, snapshot, retry-failed endpoints with regenerated API |

## Deviations from Plan

### Merged Commits (Process)

**Tasks 1 and 2 committed atomically** rather than separately. The pre-commit hook runs `make precommit` which includes `gen-api-check` (regenerates API then asserts no diff). Since Task 1 changes the backend endpoints, any commit of backend-only files would fail the gen-api-check gate until the shared/api files are also updated. Both tasks were staged and committed together.

### Technical Deviations

**1. [Rule 3 - Blocking] Used StreamingResponse instead of EventSourceResponse**
- **Found during:** Task 1
- **Issue:** `fastapi.sse.EventSourceResponse` expects an `AsyncIterator[ServerSentEvent]` return type, but Pyright's strict mode has trouble with generator functions returning `StreamingResponse` when `response_class` is set. Additionally, the SSE endpoint needs manual control over the event format (event/id/data fields).
- **Fix:** Used `StreamingResponse` with `media_type="text/event-stream"` and a manual `_format_sse()` helper that serializes event dicts to SSE wire format. Functionally identical to EventSourceResponse but with full type safety and explicit control.
- **Files modified:** `backend/app/api/v1/scans.py`

## Known Stubs

None. All endpoints are fully wired to the existing scan_service background task and scan_events persistence layer from Plan 02-01.

## Threat Flags

None. All endpoints match the plan's threat model. No new network surface beyond what was specified.

## Self-Check: PASSED

- All key files verified present on disk
- Commit 96b42bb verified in git log
- `make precommit` passed (lint, typecheck, test, gen-api-check, fmt-check)
