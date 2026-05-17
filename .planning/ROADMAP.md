# Roadmap: Parity-Explore

## Overview

Parity-Explore transforms authorized repositories into structured knowledge bases by extracting source-backed institutional memories. The roadmap progresses through trust-dependency ordering: authorization and durable state first, then artifact ingestion, extraction, reconciliation, and finally the dashboard surfaces that deliver user value. Each phase completes a coherent vertical slice, and no memory reaches the user without passing through the validation and confidence gates established in earlier phases.

## Phases

**Phase Numbering:**

- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Foundation & Authorization** - Durable data model, OAuth VCS connections, repository authorization, and source artifact persistence
- [x] **Phase 2: Ingestion & Event Streaming** - Bounded scan execution, provider-neutral artifact fetching, SSE event pipeline with reconnection
- [x] **Phase 3: Extraction Pipeline** - Multi-agent memory extraction with typed outputs, evidence spans, confidence scoring, and agent traceability
- [x] **Phase 4: Memory Reconciliation & Curation** - Deduplication, inline curation actions, bulk operations, and full-text search
- [x] **Phase 5: Dashboard & Orchestration View** - Multi-tab product dashboard, live agent DAG visualization, and memory browser
- [ ] **Phase 6: Architecture Diagrams & Incremental Scanning** - Auto-generated Mermaid diagrams, multiple views, and incremental scan cursors

## Phase Details

### Phase 1: Foundation & Authorization

**Goal**: Users can provide repository URLs, authenticate via OAuth only when needed for private repos, select source types, and the system durably persists source artifacts ready for extraction
**Mode:** mvp
**Depends on**: Nothing (first phase)
**Requirements**: VCS-01, VCS-02, VCS-03, VCS-04, VCS-05, SCAN-01
**Success Criteria** (what must be TRUE):

  1. User can provide a public repository URL and begin scanning without any account creation or login
  2. User can authenticate via GitHub/GitLab OAuth when private repository access is needed (no separate account required)
  3. User can select which source types to scan (code, PRs/MRs, reviews, issues, commits, docs/wiki, pipelines)
  4. System persists raw source artifacts with provider, type, external ID, URL, timestamps, and content hash before any extraction begins
  5. VCS adapter layer is provider-neutral so extraction pipeline code never references GitHub or GitLab directly

**Plans**: 3 plans

Plans:
**Wave 1**

- [x] 01-01-PLAN.md — Public repo URL probe, source type selection UI, GitHub adapter, artifact persistence (VCS-01, VCS-04, VCS-05, SCAN-01)

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 01-02-PLAN.md — GitHub OAuth flow, private repo detection, session rotation, post-OAuth URL pre-fill (VCS-02)

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 01-03-PLAN.md — GitLab OAuth flow, GitLab VCS adapter, scan history display (VCS-03)

### Phase 2: Ingestion & Event Streaming

**Goal**: Users can initiate a bounded scan and observe real-time progress through server-sent events, with graceful reconnection on dropped connections
**Mode:** mvp
**Depends on**: Phase 1
**Requirements**: SCAN-02, OBS-01, OBS-04
**Success Criteria** (what must be TRUE):

  1. User can initiate a scan with configurable depth (defaulting to ~20 recent PRs/MRs and ~30 recent commits) and see artifacts being fetched from the authorized repository
  2. System streams scan lifecycle events to the browser via SSE, and the frontend renders progress updates in real time
  3. Dropped browser sessions can reconnect and rebuild state from a snapshot plus missed events (after=event_id pattern)

**Plans**: 3 plans

Plans:

**Wave 1**

- [x] 02-01-PLAN.md — Scan event model, depth preset schema, and run_scan background task with SSE event emission (SCAN-02, OBS-01, OBS-04)

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 02-02-PLAN.md — SSE streaming endpoint, snapshot API, and POST /scans async refactor (OBS-01, OBS-04, SCAN-02)

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 02-03-PLAN.md — Frontend depth chips, SSE hook with reconnect, progress view, and completion summary (SCAN-02, OBS-01, OBS-04)

### Phase 3: Extraction Pipeline

**Goal**: The system can extract typed, source-backed memories from ingested artifacts through specialist agents, with confidence scoring and full agent traceability
**Mode:** mvp
**Depends on**: Phase 2
**Requirements**: EXTR-01, EXTR-02, EXTR-03, EXTR-04, EXTR-05
**Success Criteria** (what must be TRUE):

  1. Extraction pipeline produces typed memory records (Decision, Rejected Approach, Pattern, Bug Lesson, Convention, Risk, etc.) from ingested source artifacts
  2. Every extracted memory includes source artifact references, evidence spans, and a computed confidence level (Low/Medium/High) with stored reasoning
  3. High confidence is blocked when primary source evidence is missing, synthetic, or unverifiable
  4. Memories pass source health validation and schema checks before activation (no manual review queue); active memories are visually differentiated by confidence level
  5. User can inspect which extraction agent produced each memory and trace back to the originating source artifacts

**Plans**: 3 plans

Plans:

**Wave 1**

- [x] 03-01-PLAN.md — ORM models (Memory + ExtractionRun), LLM provider protocol with OpenAI implementation, token chunker, DecisionAgent specialist (EXTR-01, EXTR-02, EXTR-03, EXTR-05)

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 03-02-PLAN.md — All 6 specialist agents, fan-out dispatcher, merge/dedup/activation gate, extraction service with scan lifecycle integration and SSE events (EXTR-01, EXTR-02, EXTR-03, EXTR-04)

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 03-03-PLAN.md — Memory API endpoints with provenance, frontend extraction progress display, confidence-differentiated UI (EXTR-04, EXTR-05)

### Phase 4: Memory Reconciliation & Curation

**Goal**: Users can manage, clean up, search, and curate their extracted memories through inline actions, bulk operations, and full-text search
**Mode:** mvp
**Depends on**: Phase 3
**Requirements**: MEM-01, MEM-02, MEM-03, MEM-04, MEM-05
**Success Criteria** (what must be TRUE):

  1. User can dismiss, edit, flag, merge, confirm, and supersede individual memories inline without navigating to a separate review queue
  2. System automatically deduplicates overlapping candidate memories, and user can confirm-all or review and override individual merge decisions
  3. User can bulk select memories by type, scope, confidence range, or status and apply batch actions
  4. User can search memories by full text across titles, summaries, rationale, paths, source titles, and participants

**Plans**: 3 plans

Plans:

**Wave 1**

- [x] 04-01-PLAN.md — Backend foundation: migration, action endpoint, state machine, reconciliation service (MEM-01, MEM-02, MEM-03)

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 04-02-PLAN.md — Bulk operations endpoint, full-text search with pg_trgm ranking, status filter (MEM-04, MEM-05)

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 04-03-PLAN.md — Frontend curation page with card list, inline actions, bulk toolbar, search bar, merge preview (MEM-01, MEM-03, MEM-04, MEM-05)

### Phase 5: Dashboard & Orchestration View

**Goal**: Users can browse a multi-tab dashboard with repository overview, memory browser, and decision timeline, while observing live extraction progress through the agent orchestration DAG
**Mode:** mvp
**Depends on**: Phase 4
**Requirements**: DASH-01, DASH-02, DASH-03, OBS-02, OBS-03
**Success Criteria** (what must be TRUE):

  1. User can view a Repository Overview tab showing connected repos, last scan time, selected source types, memory counts by type/status/confidence, and source health summary
  2. User can browse a Memory Browser tab with filtering by repo, type, status, confidence, source type, scope/module/path, date range, and scan
  3. User can view a Decision Timeline tab with chronological summary-first entries that expand to show full source-backed detail
  4. User can watch a live Agent Orchestration View showing a grouped agent-type DAG with lifecycle statuses, artifact counters, and heartbeat indicators
  5. Agent Orchestration View includes a detail sidebar showing inputs, progress percentage, outputs, and entities scanned for each selected agent

**Plans**: 4 plans
**UI hint**: yes

Plans:

**Wave 1**

- [x] 05-01-PLAN.md — Backend overview endpoint, frontend routing, sidebar nav, Overview page with stat cards and source health (DASH-01)

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 05-02-PLAN.md — React Flow orchestration DAG panel with live SSE state, animated edges, agent detail sidebar (OBS-02, OBS-03)
- [x] 05-03-PLAN.md — Memory Browser page with cursor-paginated endpoint, filter bar, chips, infinite scroll (DASH-02)

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 05-04-PLAN.md — Decision Timeline page with expandable entries, date markers, rejected approach variant, post-scan CTA update (DASH-03)

### Phase 6: Architecture Diagrams & Incremental Scanning

**Goal**: The system generates validated architecture diagrams with multiple views and clickable nodes, and can run incremental scans to keep memories current as the repository evolves
**Mode:** mvp
**Depends on**: Phase 5
**Requirements**: DASH-04, DASH-05, SCAN-03, SCAN-04
**Success Criteria** (what must be TRUE):

  1. User can view an Architecture Diagram tab with auto-generated Mermaid.js diagrams compiled from a validated structured graph (not raw LLM output)
  2. Architecture diagrams expose multiple useful views for complex repositories, with clickable source-linked nodes and memory badges on relevant components
  3. System tracks per-source incremental scan cursors and can detect new or updated artifacts since the last scan
  4. User can trigger an incremental scan that picks up only changed artifacts, and stale or superseded memories are flagged accordingly

**Plans**: 3 plans
**UI hint**: yes

Plans:

- [ ] 06-01: TBD
- [ ] 06-02: TBD
- [ ] 06-03: TBD

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 → 5 → 6

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation & Authorization | 3/3 | Complete | 2026-05-16 |
| 2. Ingestion & Event Streaming | 3/3 | Complete | 2026-05-16 |
| 3. Extraction Pipeline | 3/3 | Complete | 2026-05-17 |
| 4. Memory Reconciliation & Curation | 3/3 | Complete | 2026-05-17 |
| 5. Dashboard & Orchestration View | 4/4 | Complete | 2026-05-17 |
| 6. Architecture Diagrams & Incremental Scanning | 0/3 | Not started | - |
