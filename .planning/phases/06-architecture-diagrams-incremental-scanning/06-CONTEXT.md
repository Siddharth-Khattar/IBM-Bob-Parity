# Phase 6: Architecture Diagrams & Incremental Scanning - Context

**Gathered:** 2026-05-17
**Status:** Ready for planning

<domain>
## Phase Boundary

The system generates validated architecture diagrams with two views (System Context and Module Dependency) and clickable source-linked nodes with memory badges. Users can trigger incremental scans that detect new or updated artifacts since the last scan, flag stale or orphaned memories, and update the architecture graph accordingly. A new specialist extraction agent analyzes both code structure and conversational signals to build a persisted, validated architecture graph that renders as Mermaid.js diagrams.

</domain>

<decisions>
## Implementation Decisions

### Diagram Views
- **D-01:** Two architecture views in MVP: System Context (high-level logical subsystems and their relationships) and Module Dependency (feature modules and cross-cutting concerns). Additional views (Data Flow, Deployment, Memory Overlay) deferred to v2.
- **D-02:** Toggle buttons (segmented control) above the diagram canvas to switch between System Context and Module Dependency views. Compact, instantly scannable, consistent with the filter chip pattern used elsewhere.
- **D-03:** Diagram nodes represent logical components (Auth, Scanning, Extraction, Curation, Dashboard, etc.) rather than raw directory paths. System Context shows logical subsystems; Module Dependency shows feature modules. Requires LLM interpretation to name and group components.
- **D-04:** Memory count badges appear on nodes in both views. Each node shows how many memories are attached to the component it represents, providing knowledge density visibility at every zoom level.

### Graph Construction
- **D-05:** A new Architecture Extraction Agent (7th specialist agent) builds the structured graph during the extraction phase. Fits the existing "AI proposes, deterministic system commits" pattern. Agent output is a structured JSON graph (nodes + edges) that gets validated before persistence.
- **D-06:** Architecture agent analyzes both code structure artifacts (imports, directory layout, module boundaries) and conversational signals (PR descriptions, commit messages, review discussions mentioning architecture). Requires extending the existing artifact filtering to preserve code structure info alongside the conversational content.
- **D-07:** Graph validation requires file existence checks. Every node in the graph must map to at least one real file or directory in the repository. Edges must reference real import/call paths. Nodes that can't be verified against the repository are dropped or marked "unverified."
- **D-08:** Architecture graph persists as a relational model (ArchNode, ArchEdge tables) built during extraction. Diagram tab reads from the database. Enables diffing between scans to show what changed architecturally. Consistent with "database-first durability" principle.

### Stale Memory Handling
- **D-09:** When an incremental scan detects updated source artifacts, affected memories are flagged as "stale" with a visual warning badge. A "Re-extract from updated sources" action is offered. Memories remain ACTIVE but display the stale indicator. Non-destructive, user-controlled re-processing.
- **D-10:** Stale memories show an amber/yellow warning icon on the memory card, using the existing semantic color tokens `text-warning` / `bg-warning-bg`. Architecture diagram node badges show stale counts separately (e.g., "12 memories, 3 stale").
- **D-11:** When a source artifact is deleted or becomes inaccessible, affected memories are flagged as "orphaned" (distinct from "stale"). Orphaned memories lose their source provenance link but the knowledge may still be valid. User decides whether to keep or dismiss.

### Incremental Scan UX
- **D-12:** Users trigger incremental scans via a manual "Rescan" button on the Repository Overview page. Button displays time since last scan. No automatic or time-based nudges in MVP.
- **D-13:** Incremental scan reuses the same SSE progress view and orchestration DAG panel as a full scan. Agents show reduced artifact counts but the same lifecycle. Zero new UI components needed for progress visualization.
- **D-14:** After incremental scan completion, a delta summary banner appears on the Overview page: "Incremental scan complete: N new memories, N flagged stale, N orphaned. Architecture diagram updated." With clickable links to affected items.
- **D-15:** Incremental scan always checks all source types for changes since the last scan. No depth selection or source type picker needed since it only fetches deltas. Simple, predictable.

### Claude's Discretion
- Exact Mermaid diagram rendering approach (client-side mermaid.js library integration)
- Architecture agent prompt engineering and structured output schema design
- Incremental cursor data model (JSONB per-source-type cursors on Scan or separate table)
- Mermaid theme and node styling within design system constraints
- Segmented control component implementation details
- Delta summary banner layout and animation timing
- ArchNode/ArchEdge schema details (columns, indexes)
- Code structure artifact filtering rules (what code info to preserve for architecture agent)

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Design System
- `docs/DESIGN_SYSTEM.md` -- Design tokens, component patterns (`.surface-card`, `.chip`, semantic colors), motion specs (160ms hover, 120ms focus, 280ms reveal)

### Project Context
- `.planning/ROADMAP.md` -- Phase 6 success criteria and requirements (DASH-04, DASH-05, SCAN-03, SCAN-04)
- `.planning/REQUIREMENTS.md` -- Full requirement definitions for DASH-04, DASH-05, SCAN-03, SCAN-04; implementation notes on diagram interaction and design system compliance

### Prior Phase Decisions
- `.planning/phases/03-extraction-pipeline/03-CONTEXT.md` -- D-01 through D-16: Extraction agent architecture, fan-out dispatcher, memory data model, LLM provider protocol, SSE event patterns
- `.planning/phases/04-memory-reconciliation-curation/04-CONTEXT.md` -- D-01 through D-16: Curation actions, deduplication, search infrastructure, memory card layout
- `.planning/phases/05-dashboard-orchestration-view/05-CONTEXT.md` -- D-01 through D-17: Dashboard navigation (sidebar items), repo-scoped URLs, orchestration DAG with React Flow, right sidebar agent detail

### Key Implementation Files
- `backend/app/vcs/adapter.py` -- VCS adapter protocol with fetch methods (PRs, commits, issues, wiki, pipelines). Needs `since` parameter extension for incremental scanning
- `backend/app/services/scan_service.py` -- Scan execution with SSE events, async task pattern, depth presets. Extend with incremental scan mode
- `backend/app/extraction/dispatcher.py` -- Fan-out dispatcher to specialist agents. Add ArchitectureAgent to the agent roster
- `backend/app/db/models/scan.py` -- Scan model (status, depth_preset, artifact_count). Needs incremental cursor fields
- `backend/app/db/models/source_artifact.py` -- SourceArtifact model (external_id, content_hash, fetch_status, payload). Content hash enables change detection
- `backend/app/db/models/memory.py` -- Memory model (type, status, confidence, payload). Needs stale/orphaned status support
- `frontend/src/pages/repo-overview-page.tsx` -- Repository Overview page. Add "Rescan" button and delta summary banner
- `frontend/src/app/router.tsx` -- Route registration. Add `/repos/:repoId/architecture` route
- `frontend/src/components/layout/app-shell-sidebar.tsx` -- Sidebar nav. Add "Architecture" menu item under Dashboard group

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `backend/app/extraction/agents/` -- Existing 6 specialist agents (DecisionAgent, PatternAgent, etc.). Architecture agent follows the same base class and structured output pattern.
- `backend/app/extraction/merger.py` -- Merge/dedup step after agent completion. Architecture graph validation can follow a similar post-processing pattern.
- `frontend/src/components/onboarding/scan-progress.tsx` -- SSE progress hook and progress view. Reusable for incremental scan progress.
- `frontend/src/components/dashboard/orchestration-dag.tsx` -- React Flow DAG panel with animated edges and agent nodes. Incremental scan reuses this without modification.
- `frontend/src/components/memories/memory-card.tsx` -- Memory card with confidence chip and inline actions. Extend with stale/orphaned badge.
- `@xyflow/react` (React Flow) -- Already installed for orchestration DAG. Could be used for interactive architecture diagrams alongside Mermaid rendering.

### Established Patterns
- JSONB payload for flexible content (SourceArtifact, Memory, potential ArchNode metadata)
- StrEnum for status fields with explicit transitions (ScanStatus, MemoryStatus)
- SSE streaming via StreamingResponse with manual formatting
- Session-scoped access via `parity_session` cookie with `_assert_scan_ownership()`
- TanStack Query for data fetching with infinite scroll (Memory Browser pattern)
- Design system: `.surface-card`, `.btn-primary`, `.chip`, semantic color tokens
- LLM provider protocol for agent calls (configurable, GPT-4o default)

### Integration Points
- New ArchitectureAgent registered in extraction dispatcher alongside existing 6 agents
- New ArchNode, ArchEdge ORM models in `backend/app/db/models/`
- New Alembic migration for architecture graph tables and incremental cursor fields
- New `GET /repos/:repoId/architecture` endpoint for graph data + Mermaid output
- New Architecture Diagram page at `/repos/:repoId/architecture` with Mermaid rendering
- New sidebar item "Architecture" under Dashboard group
- "Rescan" button on Overview page triggering incremental scan endpoint
- VCS adapter methods extended with `since` parameter for delta fetching
- Memory model extended with stale/orphaned indicators
- Mermaid.js NPM package added to frontend dependencies

</code_context>

<specifics>
## Specific Ideas

- Architecture agent's structured output should be a JSON graph with typed nodes (component, service, database, external_api) and typed edges (imports, calls, depends_on, stores_data_in), validated against actual repository file paths
- The Mermaid rendering should support both System Context (C4-style) and Module Dependency (flowchart LR) diagram types, switchable via the toggle control
- Delta summary banner should use the design system `.surface-card` with a `bg-success-bg` tint for successful incremental scans, including clickable links that filter the Memory Browser to show only affected memories
- Node click in the architecture diagram should open the right sidebar (same slot used by agent detail in the orchestration DAG) showing: component name, mapped file paths, attached memory count by type, and a mini-list of memory titles with confidence chips

</specifics>

<deferred>
## Deferred Ideas

None -- discussion stayed within phase scope.

</deferred>

---

*Phase: 6-Architecture Diagrams & Incremental Scanning*
*Context gathered: 2026-05-17*
