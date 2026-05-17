# Requirements: Parity-Explore

**Defined:** 2026-05-16
**Core Value:** Engineering teams can reliably discover why a codebase is the way it is, what was tried before, and what the team has learned, without having to reconstruct that history from scattered repository artifacts.

## v1 Requirements

Requirements for initial release. Each maps to roadmap phases.

### VCS Integration

- [x] **VCS-01**: User can provide a public repository URL and initiate scanning without any account creation or authentication
- [x] **VCS-02**: User can authenticate via GitHub OAuth when scanning private GitHub repositories (no separate account required)
- [x] **VCS-03**: User can authenticate via GitLab OAuth when scanning private GitLab repositories (no separate account required)
- [x] **VCS-04**: User can select which source types to scan per repository (code, PRs/MRs, reviews, issues, commits, docs/wiki, pipelines)
- [x] **VCS-05**: System uses a provider-neutral adapter layer so extraction pipeline is VCS-agnostic

### Ingestion & Scanning

- [x] **SCAN-01**: System persists durable raw source artifacts with provider, type, external ID, URL, timestamps, content hash, and fetch health before extraction begins
- [ ] **SCAN-02**: User can initiate a bounded initial scan (defaulting to ~20 recent PRs/MRs and ~30 recent commits) with configurable source depth
- [ ] **SCAN-03**: System tracks per-source incremental scan cursors (last PR/MR, commit SHA, issue update time, pipeline page, wiki revision, code tree hash)
- [ ] **SCAN-04**: System can run incremental scans as repository artifacts change, detecting new and updated sources

### Extraction Pipeline

- [x] **EXTR-01**: Multi-agent extraction pipeline produces typed memory records (Decision, Rejected Approach, Pattern, Anti-Pattern, Bug Lesson, Review Rule, Architecture Constraint, Pipeline Lesson, Ownership Note, Convention, Risk)
- [x] **EXTR-02**: Every extracted memory has source-backed evidence with artifact references, evidence spans, and confidence scoring (Low/Medium/High)
- [x] **EXTR-03**: High confidence requires explicit evidence or corroboration; missing/synthetic primary sources block High confidence
- [x] **EXTR-04**: Extracted memories become active by default after passing source health checks and schema validation (no manual review queue), while remaining visually distinct by confidence level
- [x] **EXTR-05**: User can inspect which extraction agent produced each memory and from which source artifacts

### Memory Management

- [ ] **MEM-01**: User can dismiss, edit, flag, merge, confirm, and supersede memories inline without a separate review queue
- [ ] **MEM-02**: System automatically deduplicates and reconciles overlapping candidate memories using deterministic keys and semantic similarity
- [ ] **MEM-03**: User can confirm-all or let the system auto-resolve deduplication, with ability to review and override individual merge decisions
- [ ] **MEM-04**: User can bulk select memories by type, scope, confidence range, source health, or status and apply batch actions (flag, remove, re-scope, merge)
- [ ] **MEM-05**: User can search memories by full text across titles, summaries, rationale, paths, source titles, and participants (pg_trgm)

### Dashboard

- [ ] **DASH-01**: User can view a Repository Overview tab showing connected repos, last scan, selected sources, memory counts by type/status/confidence, and source health summary
- [ ] **DASH-02**: User can browse a Memory Browser tab with filtering by repo, type, status, confidence, source type, source health, scope/module/path, date range, and scan
- [ ] **DASH-03**: User can view a Decision Timeline tab showing chronological decisions with summary-first entries and expandable source-backed detail
- [ ] **DASH-04**: User can view an Architecture Diagram tab with auto-generated source-linked Mermaid.js diagrams
- [ ] **DASH-05**: Architecture diagrams expose multiple views for complex repositories with clickable source-linked nodes and memory badges

### Observability & Streaming

- [ ] **OBS-01**: System streams scan lifecycle events to the frontend through SSE with graceful recovery and REST polling fallback
- [ ] **OBS-02**: User can watch a live Agent Orchestration View showing a grouped agent-type DAG with statuses, counters, and heartbeats
- [ ] **OBS-03**: Agent Orchestration View includes a detail sidebar showing inputs, progress, outputs, and entities scanned per agent
- [ ] **OBS-04**: System supports scan event replay with snapshot and after=event_id reconnection for dropped browser sessions

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Search & Discovery

- **SRCH-01**: User can search memories using natural language queries powered by pgvector semantic embeddings
- **SRCH-02**: System explains "Why surfaced?" for each search result (scope match, semantic match, confidence, recency)

### Memory Relations

- **REL-01**: System captures memory relations (depends_on, blocks, supersedes, duplicates, conflicts_with, corroborates)
- **REL-02**: User can explore a decision dependency graph showing how decisions relate to each other

### Diagrams

- **DIAG-01**: System generates Module Flow, Data Flow, Deployment, and Memory Overlay views beyond System Context
- **DIAG-02**: User can export diagrams as PNG/SVG in addition to Mermaid text

### Operational

- **OPS-01**: Scan scope estimation showing expected artifacts, time, and rate-limit risk before scan begins
- **OPS-02**: User can cancel an in-progress scan with clean worker shutdown
- **OPS-03**: User can retry a failed agent from the Orchestration View UI

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| MCP server exposure | Deferred to Phase 1.5; memory schema and curation quality must stabilize first |
| Organization-level memory aggregation | Deferred to Phase 1.5; cross-repo needs stronger trust and access-control primitives |
| Guided SDLC workflows (planning, issue creation, sprint management) | Reserved for Parity Phase 2; Explore is read-only discovery |
| Code generation or repository modification | Product non-goal; Explore surfaces knowledge, it does not write code |
| Enterprise RBAC/SSO | Deferred; MVP focuses on single-user explicit authorization |
| Two-way diagram editing | Creates source-of-truth conflicts; diagrams are auto-generated and immutable |
| Browser-local PAT handling | Unsafe for trust-focused product; use OAuth with server-side storage |
| Deep pipeline log parsing | Logs are huge, noisy, provider-specific; start with pipeline metadata only |
| Graph database | PostgreSQL with relations, JSONB, pg_trgm, and pgvector is sufficient for v1 |

## Implementation Notes

- **No user accounts:** MVP has no registration, login, or session management. Users provide repo URLs directly. OAuth flows are triggered only for private repository access. Server-side session (cookie/token) ties OAuth grants to the browser session without requiring account creation.
- **Active by default:** Memories pass source health validation and schema checks before activation. "Active" means visible and interactive, not "fully trusted." Confidence bands (Low/Med/High) communicate trust level. No manual review queue gating activation.
- **Diagram interaction:** Node clicks open an in-app detail sidebar (source refs, attached memories, confidence). "Open in VCS" is a secondary action within the sidebar.
- **Decision Timeline UI:** When this feature reaches implementation, the user must be consulted for specific UI design or component choice before building.
- **Design system compliance:** All frontend components must follow `docs/DESIGN_SYSTEM.md`. Use design system utilities (`.btn-primary`, `.input-brand`, `.chip`, `.surface-card`) over shadcn defaults. Typography: `font-display` for headings, `font-utility` for eyebrows/labels, exact pixel sizes from the scale. Colors: semantic tokens (`text-ink`, `text-ink-soft`, `bg-brand`, `text-success`, `bg-warning-bg`, `text-danger`) over raw Tailwind classes. Motion: 160ms hover, 120ms focus, 280ms reveal with `cubic-bezier(0.22, 1, 0.36, 1)`.
- **Deduplication UX:** Should be primarily automated (agent-driven reconciliation) with user able to confirm-all or review individual decisions.
- **Demo scale**: MVP targets ~150 commits, ~200 PRs/MRs per repository. Architecture optimizes for scanning speed over deep processing. No scan budgeting, sharding, or large-scale rate limit handling needed.
- **Pre-extraction filtering**: VCS adapter layer filters bot comments (Dependabot, Renovate, CI bots), trivial PRs (<10 changed lines with no discussion), and auto-generated diff content (lockfiles, generated code) before any content reaches the extraction pipeline.
- **Curated LLM input**: Extraction agents receive discussion threads, metadata, and diff stats rather than full raw diffs. Full code diffs are not stored or processed since decision signal lives in conversations.
- **Recency-biased scanning**: Default first pass analyzes the last ~20 PRs/MRs and ~30 commits rather than the full history. Recent activity has the highest decision signal and keeps initial scans fast. Deeper historical analysis is available on demand.

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| VCS-01 | Phase 1 | Complete (Plan 01) |
| VCS-02 | Phase 1 | Complete (Plan 02) |
| VCS-03 | Phase 1 | Complete (Plan 03) |
| VCS-04 | Phase 1 | Complete (Plan 01) |
| VCS-05 | Phase 1 | Complete (Plan 01) |
| SCAN-01 | Phase 1 | Complete (Plan 01) |
| SCAN-02 | Phase 2 | Pending |
| SCAN-03 | Phase 6 | Pending |
| SCAN-04 | Phase 6 | Pending |
| EXTR-01 | Phase 3 | Complete |
| EXTR-02 | Phase 3 | Complete |
| EXTR-03 | Phase 3 | Complete |
| EXTR-04 | Phase 3 | Complete |
| EXTR-05 | Phase 3 | Complete |
| MEM-01 | Phase 4 | Pending |
| MEM-02 | Phase 4 | Pending |
| MEM-03 | Phase 4 | Pending |
| MEM-04 | Phase 4 | Pending |
| MEM-05 | Phase 4 | Pending |
| DASH-01 | Phase 5 | Pending |
| DASH-02 | Phase 5 | Pending |
| DASH-03 | Phase 5 | Pending |
| DASH-04 | Phase 6 | Pending |
| DASH-05 | Phase 6 | Pending |
| OBS-01 | Phase 2 | Pending |
| OBS-02 | Phase 5 | Pending |
| OBS-03 | Phase 5 | Pending |
| OBS-04 | Phase 2 | Pending |

**Coverage:**
- v1 requirements: 28 total
- Mapped to phases: 28
- Unmapped: 0

---
*Requirements defined: 2026-05-16*
*Last updated: 2026-05-16 after roadmap creation*
