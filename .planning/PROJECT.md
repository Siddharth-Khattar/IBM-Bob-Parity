# Parity-Explore

## What This Is

Parity-Explore is a codebase intelligence platform that turns authorized repositories into structured, searchable knowledge bases. It scans source code, pull and merge requests, reviews, issues, commits, pipelines, wikis, and documentation to extract source-backed memories about decisions, patterns, rejected approaches, bug lessons, conventions, and risks. The initial product is a single-repository Explore experience built on an existing full-stack scaffold rather than a completed product implementation.

## Core Value

Engineering teams can reliably discover why a codebase is the way it is, what was tried before, and what the team has learned, without having to reconstruct that history from scattered repository artifacts.

## Requirements

### Validated

<!-- Shipped and confirmed valuable. -->

- ✓ Full-stack scaffold exists with React/Vite frontend, FastAPI backend, shared OpenAPI client generation, Docker, CI, and Terraform deployment foundations - existing scaffold
- ✓ Basic design-system and shell surface exists for future product UI work - existing scaffold
- ✓ Backend health/readiness endpoints and database session/migration plumbing exist - existing scaffold
- ✓ Codebase mapping confirms no real Parity-Explore product workflow, domain model, authentication, repository integration, memory extraction, dashboard, or curation behavior is implemented yet - existing scaffold boundary

### Active

<!-- Current scope. Building toward these. -->

- [ ] Users can connect GitHub and GitLab accounts through an explicit authorization flow.
- [ ] Users can authorize specific repositories and source types before any scan starts.
- [ ] The system can ingest code structure, PRs/MRs, review comments, issues, commits, documentation, and pipeline metadata through a provider-abstracted VCS layer.
- [ ] A multi-agent extraction pipeline can produce typed repository memory records with summary, rationale, scope, source artifacts, confidence, status, ownership, and trigger conditions.
- [ ] Every extracted memory is source-backed and confidence-scored, with High confidence requiring explicit evidence or corroboration.
- [ ] Extracted memories become active by default while still supporting inline dismiss, edit, flag, and merge actions.
- [ ] Users can bulk clean up memories by type, scope, confidence range, or status after large scans.
- [ ] Users can watch a live Agent Orchestration View showing a DAG of extraction agents, lifecycle status, counters, and a detail sidebar with inputs, progress, outputs, and entities scanned.
- [ ] The system streams scan lifecycle events to the frontend through WebSocket or Server-Sent Events with graceful recovery or polling fallback.
- [ ] The system can generate validated Mermaid.js architecture diagrams from repository structure and extracted relationships.
- [ ] Architecture diagrams expose multiple useful views for complex repositories, with clickable source-linked nodes and memory badges.
- [ ] Users can browse a multi-tab dashboard covering Repository Overview, Architecture Diagram, Memory Browser, and Decision Timeline.
- [ ] Users can search memories by full text and filter by memory type, status, confidence, source type, scope/module, date range, and repository.
- [ ] Users can view a per-repository Decision Timeline that explains decisions chronologically with summary-first entries and expandable detail.
- [ ] The system can run incremental scans as repository artifacts change, while tracking stale or superseded knowledge.
- [ ] PostgreSQL persists users, repositories, scans, memories, source artifacts, diagrams, audit history, trigram search indexes, and vector embeddings.

### Out of Scope

<!-- Explicit boundaries. Includes reasoning to prevent re-adding. -->

- MCP server exposure - deferred to Phase 1.5 so the MVP can prove single-repository extraction and curation quality first.
- Organization-level memory aggregation, promotion workflows, and governance - deferred to Phase 1.5 because cross-repo knowledge requires stronger trust and access-control primitives.
- Guided SDLC workflows, implementation planning, issue creation, sprint planning, or project management write operations - reserved for Parity Phase 2.
- Code generation or repository modification - Explore organizes and surfaces knowledge; it does not write user code.
- Enterprise RBAC, SSO, advanced analytics, Slack/Teams notifications, and CI/CD repair automation - not required to validate the core Explore loop.
- Deep pipeline log parsing - MVP can use pipeline metadata, while full log intelligence is deferred to Phase 1.5.
- Editable two-way diagramming - MVP diagrams are auto-generated and immutable, with export to Mermaid for external editing.
- Silent or unauthorized scanning - every repository and source category must be explicitly authorized by the user.

## Context

The product problem is institutional memory loss in engineering teams. Decisions, rejected approaches, review rules, bug lessons, deployment practices, and conventions are scattered across PR discussions, commits, issues, docs, and pipeline history, which makes the history hard for new developers, engineering leads, DevEx teams, founders, enterprise teams, and AI-assisted workflows to discover.

Parity-Explore is strategically positioned as a codebase intelligence platform rather than a code search tool, documentation replacement, static analyzer, or implementation planner. Its value depends on precision, provenance, and trust: a smaller set of well-evidenced memories is better than a broad set of noisy guesses.

The repository is currently a brownfield scaffold. The codebase map in `.planning/codebase/` identifies a React 19 + Vite 8 frontend, FastAPI 0.136 backend, PostgreSQL/SQLAlchemy/Alembic persistence foundation, shared OpenAPI TypeScript client generation, Docker, GitHub Actions, and GCP Terraform. It also identifies stale demo references and broken items-adapter assumptions that should not be treated as product functionality.

The PRD provides specific MVP decisions:

- Default scan depth is recency-based (~20 recent PRs/MRs and ~30 recent commits) rather than time-window-based. Deeper historical analysis available on demand.
- The orchestration graph groups by agent type rather than rendering one node per artifact.
- Confidence is shown as Low, Medium, and High visual indicators with color coding.
- Decision Timeline entries show title and a short summary by default, with expansion for full memory detail.
- Repositories with weak PR/review culture still extract from commits and code comments.
- Diagrams should be multiple distinct Mermaid views such as System Context and module-specific flows rather than a single massive infinite-zoom diagram.
- Architecture diagrams remain strictly auto-generated in MVP, with export to Mermaid for external editing.

## Constraints

- **Product trust**: Extraction precision, source provenance, and confidence communication matter more than memory volume because noisy memories will damage credibility.
- **Authorization**: Repository scanning must always be explicit, source-scoped, and user initiated because privacy and access control are core trust requirements.
- **Existing scaffold**: Future implementation should preserve the current monorepo boundaries: frontend in `frontend/`, backend in `backend/`, shared generated API in `shared/`, infrastructure in `infra/terraform/`, and automation in `Makefile` and `scripts/`.
- **Frontend stack**: Product UI should build on the existing React, Vite, Tailwind v4, shadcn/Radix, TanStack Query, React Router, and generated OpenAPI client conventions.
- **Design system**: All product UI must use the tokens, recipes, and component classes defined in `docs/DESIGN_SYSTEM.md` and implemented in `frontend/src/styles/globals.css`. Use `bg-brand` / `btn-primary` for CTAs (not shadcn `bg-primary`), `input-brand` for inputs, `surface-card` / `glass-panel` for containers, design system typography scale (font-display, font-utility, font-body), and functional state tokens (`text-success`, `bg-warning-bg`, `text-danger`). Do not use raw Tailwind color classes (green-*, amber-*, red-*) for semantic states.
- **Backend stack**: API and extraction services should build on FastAPI, Pydantic, SQLAlchemy async, Alembic, PostgreSQL, and the existing typed settings/logging/session lifecycle.
- **Storage**: MVP uses PostgreSQL with relational columns, JSONB for evolving memory payloads, pg_trgm for fuzzy full-text search, and pgvector for semantic retrieval groundwork.
- **Provider abstraction**: GitHub and GitLab are initial providers, but VCS integration should be designed behind a common adapter interface so additional providers can be added without changing extraction pipeline internals.
- **Diagram rendering**: Mermaid.js is the diagram output format, and generated nodes must validate against real repository files, directories, or external services.
- **Runtime feedback**: Long scans need transparent progress through a live orchestration view, since a passive loading screen would make users question whether the scan is stuck.
- **Scaffold debt**: Existing stale item-demo references, broken `/app` affordances, and missing generated item SDK symbols need to be cleaned up or avoided before product routing depends on them.
- **Demo scale**: MVP targets repositories with approximately 150 commits and 200 PRs/MRs. Architecture should optimize for scanning speed and quick accurate analysis over deep or extensive processing. The product needs to work reliably for a couple of users with low-to-moderate git usage.
- **LLM efficiency**: Extraction agents receive curated, high-value content rather than raw data dumps. Pre-filtering at the VCS adapter layer removes bot comments, trivial PRs, and auto-generated files before any LLM processing. Discussion threads and metadata carry the richest decision signal, while full raw diffs are unnecessary for memory extraction.
- **Recency bias**: Default scans analyze the most recent activity (~20 PRs/MRs, ~30 commits) rather than the full repository history. Recent artifacts carry the highest decision signal and keep initial scans fast. Deeper historical analysis is available on demand.

## Key Decisions

<!-- Decisions that constrain future work. Add throughout project lifecycle. -->

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Treat current repo as scaffold, not product implementation | The user clarified there are no real features yet, and the codebase map confirms only design-system, backend, shared API, and infra foundations exist | Pending |
| MVP focuses on single-repository memory extraction | Single-repo quality is the narrowest credible way to prove extraction, provenance, dashboard, curation, and diagrams | Pending |
| Memories are active by default | The knowledge base should become useful without requiring users to approve every item first | Pending |
| Confidence is visual Low/Medium/High rather than numeric-first | Users need quick trust signals without having to interpret raw scores | Pending |
| Default scan depth is recency-based (~20 PRs, ~30 commits) | Recent activity carries the highest decision signal and keeps first scans fast. Supersedes the earlier 3-month time-window approach with artifact-count-based depth. Deeper on demand. | Pending |
| Orchestration view groups by agent type | Grouped nodes keep large scans understandable while still showing progress and streaming details in a sidebar | Pending |
| Diagrams are auto-generated and immutable in MVP | Two-way diagram editing is outside the core knowledge extraction loop and could distract from trust in generated outputs | Pending |
| PostgreSQL is the primary store with JSONB, pg_trgm, and pgvector | This keeps structured querying, flexible memory payloads, text search, and semantic retrieval in one operational system | Pending |
| MCP and organization memory are deferred to Phase 1.5 | Programmatic and cross-repo memory access need a validated single-repo foundation first | Pending |
| No user accounts in MVP | Users provide repo URLs directly; OAuth only when private access needed. No registration, login, or session management overhead. MVP validates extraction, not user lifecycle. | Pending |
| Diagram clicks open sidebar, VCS secondary | Clicking a diagram node opens an in-app detail sidebar showing source refs, attached memories, and confidence. "Open in VCS" is a secondary action within the sidebar. | Pending |
| Memories are active after basic validation | "Active by default" means memories pass source health checks and schema validation before becoming visible, but don't require a manual review queue. Confidence differentiates trust level visually. | Pending |
| Pre-extraction filtering at adapter layer | Bot comments, trivial PRs, and auto-generated content filtered before LLM processing. Saves token cost and improves extraction signal-to-noise. Based on research into LORE's approach where unfiltered content degraded quality. | Pending |
| Demo-scale architecture (~150 commits, ~200 PRs) | MVP proves the extraction-to-dashboard loop at modest scale. Large-scale optimizations (scan budgets, transient storage TTL, sharding) deferred until the core value is validated. | Pending |
| Curated LLM input over raw dumps | Extractors receive discussion threads, metadata, and diff stats rather than full raw diffs. Decisions live in conversations, not code changes. Optimizes for speed and accuracy. | Pending |
| Recency-biased default scan depth (~20 PRs, ~30 commits) | Recent activity carries the highest decision signal. First-pass scans stay fast and focused. Deeper historical analysis available on demand but not the default path. | Pending |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `$gsd-transition`):
1. Requirements invalidated? -> Move to Out of Scope with reason
2. Requirements validated? -> Move to Validated with phase reference
3. New requirements emerged? -> Add to Active
4. Decisions to log? -> Add to Key Decisions
5. "What This Is" still accurate? -> Update if drifted

**After each milestone** (via `$gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check - still the right priority?
3. Audit Out of Scope - reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-05-16 after initialization*
