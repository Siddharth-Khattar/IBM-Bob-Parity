# Phase 2: Ingestion & Event Streaming - Context

**Gathered:** 2026-05-16
**Status:** Ready for planning

<domain>
## Phase Boundary

Users can initiate a bounded scan with configurable depth presets, observe real-time per-source-type progress through SSE, and reconnect to an in-progress or completed scan without losing state. The scan runs as an in-process async task, fetches artifacts sequentially per source type, persists events in PostgreSQL for replay, and emits heartbeats to keep the connection alive. Failed source types are skipped and surfaced inline, with a retry option for partial scans. This phase extends the VCS adapters, scan model, and source artifact persistence built in Phase 1 with streaming, progress, and resilience capabilities.

</domain>

<decisions>
## Implementation Decisions

### Scan Depth Configuration
- **D-01:** Visible depth presets as selectable chips: Quick (~20 PRs, ~30 commits), Standard (~50 PRs, ~75 commits), Deep (~100 PRs, ~150 commits). One click, no cognitive load.
- **D-02:** Depth is global across all source types. One preset controls depth for everything: PRs, commits, issues, etc. No per-source-type depth controls.
- **D-03:** Deep preset is capped at 100 PRs / 150 commits rather than fetching everything. Safety valve for repos larger than expected demo scale.
- **D-04:** Depth preset chips appear below the source-type cards and above the Start Scan button. Source types are the primary choice; depth is a secondary refinement.

### Error Resilience
- **D-05:** Skip-and-continue on source-type failure. When a single source type fetch fails (rate limit, timeout, server error), mark it as failed and continue fetching other types. The scan still completes with whatever it could get.
- **D-06:** Inline warning per source-type card showing failure details. Each source-type indicator shows a warning badge with a short message (e.g., "PRs: failed (rate limited)") rather than a blocking modal or end-of-scan toast.
- **D-07:** Retry failed types after partial scan. A "Retry failed" button re-runs only the source types that failed, keeping already-fetched artifacts intact.
- **D-08:** Three-state scan status: completed (all succeeded), partial (some failed), failed (nothing worked). Extends the current PENDING/COMPLETED/FAILED enum with PARTIAL. Gives a clear signal about scan quality.

### SSE Event Design
- **D-09:** Per-source-type lifecycle events. Events fire at source-type boundaries: "fetching PRs", "PRs complete (42 artifacts)", "fetching issues". One event per source-type transition. Low volume (~10-15 events per scan), clean ordering, matches the source-type card UI.
- **D-10:** Events include running artifact counts: artifacts_fetched and artifacts_expected (from probe estimates in Phase 1). Frontend can show "24/142 PRs fetched" per source-type card.
- **D-11:** Events persisted in a PostgreSQL table with scan_id, sequential event_id, event_type, and JSONB payload. Reconnection queries events WHERE scan_id = X AND event_id > last_seen. Database-first durability, consistent with project principles.
- **D-12:** Periodic heartbeat event (~15 seconds) while scan is active. Keeps SSE connection alive and lets the frontend detect stalls. Important since Cloud Run may throttle SSE connections.

### Progress UX
- **D-13:** Same-page transition from onboarding form to progress view. Source-type cards transform from selection toggles into progress indicators. No navigation, no context loss. Matches the Phase 1 "expand in place" pattern.
- **D-14:** Card states for progress: waiting (dimmed), fetching (animated border/spinner with count "24/142 PRs"), done (checkmark with count), failed (warning icon with message). The card grid becomes a live progress dashboard.
- **D-15:** Scan completion shows a brief summary (total artifacts, source types succeeded/failed, duration), then a prominent CTA button ("View Repository" or "Explore Memories") to navigate to the dashboard in Phase 5.
- **D-16:** No time estimates. Show artifact counts per source type ("24/142 PRs") but no ETA. Time estimates are unreliable with varying VCS API response times, and at demo scale the scan is fast enough that a timer adds noise.

### Scan Execution Model
- **D-17:** In-process async task. Start Scan creates the Scan row, returns immediately, then kicks off an asyncio task in the same FastAPI process. SSE endpoint streams events from this task. No external workers needed at demo scale.
- **D-18:** One active scan at a time per browser session. Starting another scan while one is active shows a "scan in progress" message. Simpler state management, avoids resource contention.

### Fetching Strategy
- **D-19:** Sequential source-type fetching (current pattern). Fetch one source type at a time: PRs, then commits, then issues, etc. Predictable SSE event ordering, simpler error handling, lower API rate-limit pressure. Speed difference is negligible at demo scale.

### Reconnection UX
- **D-20:** Auto-reconnect to live progress on page return. If the user closes the tab and returns mid-scan, the page detects an active scan for this session, fetches the snapshot (which source types are done, which are in progress), reconnects the SSE stream, and resumes the progress view automatically. No user action needed.
- **D-21:** If the scan finished while the user was away, show the completed summary directly (total artifacts, failures, duration, CTA) rather than returning to the landing page.

### Claude's Discretion
No areas were deferred to Claude's discretion. All decisions were made explicitly.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project Context
- `.planning/PROJECT.md` - Project constraints, key decisions, and demo-scale target
- `.planning/REQUIREMENTS.md` - SCAN-02, OBS-01, OBS-04 requirements for this phase
- `.planning/ROADMAP.md` - Phase 2 success criteria and dependency on Phase 1

### Phase 1 Decisions
- `.planning/phases/01-foundation-authorization/01-CONTEXT.md` - Onboarding flow decisions, source-type card design, artifact content depth, scale strategy

### Existing Implementation (Phase 1)
- `backend/app/db/models/scan.py` - Scan ORM model with PENDING/COMPLETED/FAILED status (extend with PARTIAL)
- `backend/app/db/models/source_artifact.py` - SourceArtifact model for persisted artifacts
- `backend/app/services/scan_service.py` - Current sequential ingest_artifacts function (refactor to emit events)
- `backend/app/schemas/scan.py` - ScanCreate, ScanRead, ArtifactCountsRead DTOs (extend for SSE events)
- `backend/app/api/v1/scans.py` - Scan API endpoint (add SSE endpoint, background task trigger)
- `backend/app/services/repo_service.py` - VCS adapter resolution and repo service
- `backend/app/db/models/repository.py` - Repository model with probe-estimated artifact counts

### Architecture Guidance
- `.planning/codebase/ARCHITECTURE.md` - Intended feature addition flow, layering patterns
- `.planning/codebase/INTEGRATIONS.md` - Current integration state, no SSE exists yet

### Design System
- `docs/DESIGN_SYSTEM.md` - Card states, animation timing (160ms hover, 120ms focus, 280ms reveal), semantic color tokens for success/warning/danger states

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `backend/app/services/scan_service.py`: Current `ingest_artifacts` function handles sequential per-source-type fetching with error handling. Refactor to emit SSE events at each source-type boundary.
- `backend/app/db/models/scan.py`: Scan model with status enum. Extend ScanStatus with PARTIAL.
- `backend/app/schemas/scan.py`: Existing DTOs for scan creation/reading. Add SSE event schemas and depth preset types.
- `backend/app/vcs/adapter.py`: VCS adapter interface with SourceType enum. Already defines the fetch methods per source type.
- `frontend/src/components/ui/`: shadcn-derived UI primitives for cards, badges, and status indicators.
- `frontend/src/lib/query-client.ts`: TanStack Query client for REST-based state. Will coexist with SSE for streaming.

### Established Patterns
- App factory with injectable settings (`create_app(settings)`) for testability
- One transaction boundary per request (commit on success, rollback on exception)
- Thin routers -> service functions -> models layering
- Database-first durability: all state persisted before rendered
- Generated OpenAPI contract consumed through `frontend/src/api/` adapters

### Integration Points
- `backend/app/api/v1/router.py` - Mount SSE streaming endpoint
- `backend/app/db/models/__init__.py` - Register ScanEvent model
- `backend/app/db/migrations/versions/` - Migration for scan_events table and scan status PARTIAL
- `frontend/src/app/router.tsx` - Scan progress view route (same-page transition, may not need new route)
- `shared/api/openapi.json` - Regenerate after new endpoints (SSE endpoint may be documented separately)

</code_context>

<specifics>
## Specific Ideas

- Source-type cards should animate their state transitions smoothly (waiting -> fetching -> done) using the design system's motion timing (280ms reveal)
- The progress-to-summary transition should feel like a natural conclusion, not a jarring page change
- Heartbeats at ~15 seconds keep Cloud Run connections alive without being chatty
- Artifact counts tie back to the probe estimates from Phase 1, giving users a sense of progress relative to what they expected

</specifics>

<deferred>
## Deferred Ideas

None - discussion stayed within phase scope

</deferred>

---

*Phase: 2-Ingestion & Event Streaming*
*Context gathered: 2026-05-16*
