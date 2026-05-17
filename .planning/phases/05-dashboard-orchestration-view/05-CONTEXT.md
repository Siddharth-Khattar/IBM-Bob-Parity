# Phase 5: Dashboard & Orchestration View - Context

**Gathered:** 2026-05-17
**Status:** Ready for planning

<domain>
## Phase Boundary

Users can browse a multi-tab product dashboard scoped to a single repository, with four views accessible via sidebar navigation: Repository Overview (with embedded live orchestration panel), Memory Browser (with rich filtering), and Decision Timeline. The orchestration panel uses React Flow to render a live agent DAG with animated edges during extraction, and collapses to a last-run summary when idle. Agent detail is accessible via the existing right sidebar slot.

</domain>

<decisions>
## Implementation Decisions

### Dashboard Navigation
- **D-01:** Dashboard views appear as sidebar menu items under a "Dashboard" group in the existing AppShellSidebar. No tab bar, no top-level peer routes. Extends the existing sidebar group pattern.
- **D-02:** The Orchestration View is NOT a separate sidebar item. It lives as a collapsible panel within the Repository Overview page. Auto-expands when a scan/extraction is active, user can collapse manually. Shows last-run summary when idle.
- **D-03:** Agent detail sidebar (inputs, progress %, outputs, entities scanned per agent) uses the existing AppShellRightSidebar slot. Opens when user clicks an agent node in the DAG.

### Agent DAG Visualization
- **D-04:** React Flow library for DAG rendering. Provides animated edges, custom node components, and pan/zoom for future scalability beyond 6 agents.
- **D-05:** Left-to-right layout: Dispatcher node on left, 6 agent nodes in the middle column, Merger node on right. Optimizes for the wide horizontal content area within the collapsible panel.
- **D-06:** Rich agent nodes showing: agent name, progress bar (artifacts processed / total), and memory count produced. Status communicated through node color (gray=queued, blue=running, green=done, red=error).
- **D-07:** Animated edges with dashed flow from dispatcher to active agents during live extraction. Active agent nodes pulse gently (~160ms per design system motion spec). Completed nodes transition to checkmark state.
- **D-08:** Idle state shows the last completed extraction run: all nodes in "done" state with final memory counts and duration. Static but informative, no empty-state placeholder.

### Decision Timeline
- **D-09:** Vertical timeline with a central connector line. Date markers on the left, decision cards branching off the line. Classic timeline pattern showing temporal flow.
- **D-10:** Collapsed entry shows: decision title, one-line truncated summary, and a source count badge (e.g., "3 sources"). Two-line compact format for scannability.
- **D-11:** Expanded entry shows: full confidence_reasoning, evidence span snippets with highlights, and clickable links to original source artifacts (PR, commit, issue URLs).
- **D-12:** Timeline includes Decision AND Rejected Approach memory types. Rejected approaches render as dimmed/struck entries branching off the same temporal point as related decisions. All other memory types live in the Memory Browser only.

### Scope & Data Model
- **D-13:** Dashboard is repo-scoped. Each view shows data for one repository at a time. Sidebar lists connected repos; clicking one loads its dashboard. URL structure: `/repos/:repoId/overview`, `/repos/:repoId/memories`, `/repos/:repoId/timeline`.
- **D-14:** Memory Browser aggregates memories across ALL scans for the selected repo by default. "Scan" is one of many optional filters (alongside type, status, confidence, source type, scope/path, date range).
- **D-15:** After scan completion, the existing CTA navigates directly to `/repos/:repoId/overview` (the Overview tab). User sees repo stats plus the orchestration panel showing the just-completed extraction.
- **D-16:** Filter bar with removable chips above the Memory Browser list. Each active filter displays as a chip; clicking a filter category opens a dropdown. Compact, doesn't steal horizontal space from memory cards.
- **D-17:** New `GET /repos/:repoId/memories` endpoint with full filter support (type, status, confidence, source_type, scope/path, date_range, scan_id). Separate from the existing scan-scoped `GET /memories?scanId=...` which remains for the curation page.

### Claude's Discretion
- Exact React Flow node dimensions and spacing
- Timeline date marker granularity (day vs week vs month grouping)
- Filter dropdown styling and animation
- Sidebar repo list ordering (alphabetical vs recent)
- Orchestration panel collapse/expand animation easing
- Memory Browser pagination strategy (infinite scroll vs page numbers)

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Design System
- `docs/DESIGN_SYSTEM.md` — Design tokens, component patterns (`.surface-card`, `.chip`, semantic colors), motion specs (160ms hover, 120ms focus, 280ms reveal)

### Project Context
- `.planning/ROADMAP.md` — Phase 5 success criteria and requirements (DASH-01, DASH-02, DASH-03, OBS-02, OBS-03)
- `.planning/REQUIREMENTS.md` — Full requirement definitions for DASH-01 through DASH-03, OBS-02, OBS-03

### Prior Phase Decisions
- `.planning/phases/03-extraction-pipeline/03-CONTEXT.md` — D-13 through D-16: ExtractionRun model, agent traceability, evidence spans, SSE event patterns
- `.planning/phases/04-memory-reconciliation-curation/04-CONTEXT.md` — D-09 through D-16: Search infrastructure (pg_trgm), memory card layout, bulk toolbar pattern

### Key Implementation Files
- `backend/app/db/models/extraction_run.py` — ExtractionRun ORM (agent_type, started_at, completed_at, memories_produced, tokens_used)
- `backend/app/services/extraction_service.py` — SSE event emission pattern (agent_started, agent_completed, extraction_completed)
- `frontend/src/components/layout/app-shell.tsx` — App shell with sidebar provider, right sidebar slot
- `frontend/src/components/layout/app-shell-right-sidebar.tsx` — Existing right sidebar component to reuse for agent detail
- `frontend/src/components/memories/memory-list.tsx` — Existing memory list with card layout (basis for Memory Browser)

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `frontend/src/components/memories/memory-card.tsx` — Memory card with confidence chip, inline actions. Basis for Memory Browser cards.
- `frontend/src/components/memories/search-bar.tsx` — Search bar component with debounced input. Reusable in Memory Browser.
- `frontend/src/components/layout/app-shell-sidebar.tsx` — Sidebar with grouped menu items. Extend with "Dashboard" group.
- `frontend/src/components/layout/app-shell-right-sidebar.tsx` — Right sidebar slot for agent detail panel.
- `frontend/src/components/onboarding/scan-completion-summary.tsx` — Scan completion CTA. Update to navigate to `/repos/:repoId/overview`.
- `backend/app/api/v1/memories.py` — Existing memory list endpoint with filter patterns (type, status, confidence, search). Reference for new repo-scoped endpoint.
- `backend/app/db/models/memory.py` — Memory model with MemoryType, MemoryStatus, ConfidenceLevel enums.

### Established Patterns
- JSONB payload for flexible content (SourceArtifact, Memory)
- Session-scoped access via `parity_session` cookie with `_assert_scan_ownership()`
- TanStack Query for data fetching with `useMutation` for async operations
- SSE streaming via `StreamingResponse` with manual formatting
- Design system: `.surface-card`, `.btn-primary`, `.chip`, semantic color tokens
- React Router nested routes under `AppShellLayout`

### Integration Points
- New sidebar items under "Dashboard" group in `app-shell-sidebar.tsx`
- New routes: `/repos/:repoId/overview`, `/repos/:repoId/memories`, `/repos/:repoId/timeline` in `router.tsx`
- New `GET /repos/:repoId/memories` endpoint in `backend/app/api/v1/repos.py` (or new file)
- New `GET /repos/:repoId/overview` endpoint for repo stats (memory counts by type/status/confidence, last scan, source health)
- New `GET /repos/:repoId/timeline` endpoint filtering Decision + RejectedApproach types, ordered by source date
- React Flow dependency added to frontend package.json
- SSE hook reuse from onboarding for live extraction updates in orchestration panel

</code_context>

<specifics>
## Specific Ideas

- Rejected Approach entries on the timeline should render visually distinct (dimmed, struck-through title, different icon) so they're immediately distinguishable from positive decisions
- The orchestration DAG should show the merge/reconciliation step as a final node after the 6 agents converge, making the full pipeline visible
- Filter chips should use the design system `.chip` pattern with semantic colors matching the filter category (e.g., confidence filters use the same green/yellow/red as confidence chips)
- When a user clicks an agent node in the DAG, the right sidebar should show: agent name, lifecycle status, artifacts processed count, memories produced, tokens used, duration, and a mini-list of memory titles produced by that agent

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 5-Dashboard & Orchestration View*
*Context gathered: 2026-05-17*
