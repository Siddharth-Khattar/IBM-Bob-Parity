# Project Research Summary

**Project:** Parity-Explore
**Domain:** Codebase intelligence, repository memory extraction, source-backed institutional knowledge
**Researched:** 2026-05-16
**Confidence:** HIGH

## Executive Summary

Parity-Explore is a codebase intelligence product that scans authorized GitHub/GitLab repositories and extracts structured, source-backed institutional memories (decisions, patterns, risks, conventions, rejected approaches) through a multi-agent LLM pipeline. Experts build this class of product with a pipeline architecture: authorize access, ingest normalized source artifacts, run specialist extraction agents, validate and deduplicate candidates through deterministic gates, compute confidence from evidence quality, and present results through search and visual surfaces. The existing monorepo scaffold (React/Vite/FastAPI/PostgreSQL/Terraform/Cloud Run) is the correct foundation and should not be replaced.

The recommended approach uses PostgreSQL as the single durable store for all state (scans, events, artifacts, memories, graphs, vectors) with extensions (pg_trgm, pgvector) rather than adding Redis, Elasticsearch, or a separate vector database. The extraction pipeline uses a hub-and-spoke DAG orchestrated by deterministic code (not another LLM), with typed input bundles and Pydantic output schemas. Architecture diagrams use a structured DiagramGraph as source of truth with Mermaid compiled deterministically as a renderer. The Agent Orchestration View uses @xyflow/react driven by durable backend events, not frontend-simulated progress. SSE handles server-to-client streaming; WebSockets are deferred.

The critical risks are synthetic/unverifiable memory trust collapse (memories citing non-existent sources), unbounded token cost explosion (large repos exhausting budgets without metering), and process-local state loss (scan state that does not survive restarts). All three are prevented by the same architectural principle: source artifacts, scan events, confidence factors, and extraction results must be persisted in PostgreSQL before they are rendered or trusted. This "database-first durability" pattern is the non-negotiable foundation.

## Key Findings

### Recommended Stack

Keep the existing monorepo scaffold. Add narrowly: `@xyflow/react` for the orchestration DAG, `mermaid` for diagram rendering, OpenAI Python SDK behind backend service boundaries, `httpx` for provider-neutral VCS adapters, and PostgreSQL extensions (pg_trgm, pgvector). Defer Redis, Celery, WebSockets, graph databases, Elasticsearch, Temporal, and separate vector databases until MVP proves needs.

**Core technologies (existing):**
- React 19 + Vite 8 + React Router 7: SPA product UI with generated API contract
- FastAPI 0.136: typed HTTP API, OpenAPI generation, SSE streaming
- PostgreSQL 18: single durable store with JSONB, pg_trgm, pgvector extensions
- SQLAlchemy async + Alembic: ORM and migrations
- TanStack Query: server-state cache for snapshots and queries
- Pydantic: backend schemas, validation, structured LLM output parsing
- Terraform + Cloud Run + Cloud SQL: existing deployment topology

**Core technologies (to add):**
- `@xyflow/react`: live agent orchestration DAG canvas
- `mermaid`: browser-side diagram rendering (compiled output, not source of truth)
- OpenAI Python SDK: behind service boundary, structured outputs, embeddings
- `httpx`: provider-neutral VCS adapter HTTP client
- `authlib`: server-owned OAuth for GitHub/GitLab connections

### Expected Features

**Must have (table stakes):**
- Explicit VCS account connection (OAuth, not browser-local PATs)
- Repository and source-type authorization before any scan
- Provider-neutral VCS adapter (GitHub + GitLab)
- Durable source artifact persistence with content hashes and health tracking
- Bounded initial scan (3-month default) with scope estimate
- Typed memory extraction (Decision, Rejected Approach, Pattern, Review Rule, Bug Lesson, Convention, Risk, Architecture Constraint)
- Source-backed evidence model with resolvable links and health indicators
- Computed confidence bands (Low/Medium/High) with stored reason components
- Deduplication and reconciliation service
- Inline memory curation (dismiss, edit, flag, merge, confirm, supersede)
- Memory Browser with filters, search, and bulk cleanup
- Live Agent Orchestration View driven by durable scan events
- SSE event streaming with snapshot + reconnection
- Auto-generated System Context architecture diagram from validated structured graph
- Repository Overview, Architecture Diagram, Memory Browser, Decision Timeline tabs
- Incremental scan cursors for ongoing currency

**Should have (differentiators):**
- Source-health gating that blocks High confidence for unresolvable sources
- Decision/noise discrimination rubric that filters LGTM, bot comments, style nits
- Computed confidence with full explainability ("Why this confidence?")
- Rejected approach mining from PR debate and issue discussions
- Review rule extraction from repeated reviewer feedback
- Memory relation graph (supersedes, conflicts_with, corroborates, duplicates)
- Multiple diagram views (System Context first, then Module Flow, Data Flow)
- Diagram graph as source of truth with provenance validation
- Candidate memory streaming during scans (labeled as candidates)
- Health audit detection (stale, source-missing, orphaned, disputed memories)

**Defer (v2+):**
- MCP server for IDE/AI clients
- Organization-level cross-repo memory aggregation
- Guided SDLC planning that consumes memories
- Proactive PR/MR guardrails and conflict warnings
- Deep pipeline log intelligence
- Enterprise RBAC, SSO, advanced analytics
- Graph database read model
- Two-way diagram editing
- Code generation or repository modification

### Architecture Approach

The system uses a hub-and-spoke DAG orchestration model with PostgreSQL-backed durable state as the single source of truth. The scan pipeline flows through three waves: (1) VCS ingestion normalizes provider artifacts, (2) parallel specialist extraction agents produce typed memory candidates from pre-assembled bundles, (3) sequential normalization stages validate, deduplicate, compute confidence, generate diagrams, and index for search. Communication between components uses a universal typed event envelope persisted to scan_events. The frontend projects state from snapshots plus SSE deltas and never owns truth.

**Major components:**
1. Auth and Access Management -- user identity, OAuth, repository authorization enforcement
2. VCS Provider Abstraction -- GitHub/GitLab adapters, rate limiting, pagination, normalized artifacts
3. Source Artifact Store -- persisted VCS artifacts with content hashes and health tracking
4. Scan Orchestrator -- lifecycle state machine, DAG scheduling, lease management, event emission
5. Worker Execution and Extraction Agents -- specialist workers with typed bundles and Pydantic schemas
6. Memory Reconciliation and Store -- validation, confidence, dedup, curation, search, embeddings
7. Diagram Generation -- evidence pack, AI graph generation, validation, deterministic Mermaid compiler

### Critical Pitfalls

1. **Synthetic/Unverifiable Memory Trust Collapse** -- Validate every source reference resolves before activation; block High confidence for missing/synthetic sources; display source health badges on every memory card. This is the product's existential risk.

2. **Unbounded Token Cost Explosion** -- Estimate cost before scan execution; implement per-scan and per-agent token budgets with circuit breakers; use tiered model routing and artifact summarization; persist usage tracking per agent run.

3. **Process-Local State Loss** -- Persist ALL scan state in PostgreSQL; use row-level state transitions with FOR UPDATE SKIP LOCKED; commit at batch boundaries; frontend rebuilds from snapshot + replay.

4. **Multi-Agent Cascade Failure** -- Use deterministic orchestration (code, not LLM); define strict typed contracts; gate downstream agents on upstream completion; isolate single-artifact failures from scan-level failure.

5. **Mermaid-as-Source-of-Truth** -- Store typed DiagramGraph as canonical artifact; compile Mermaid deterministically from validated graph; never let LLM produce final Mermaid directly.

## Implications for Roadmap

Based on dependency analysis across all research, suggested phase structure:

### Phase 1: Foundation and Data Model
**Rationale:** Everything depends on durable state. Source artifacts, scan events, and authorization are prerequisites for all downstream functionality. Research unanimously identifies database-first durability as non-negotiable.
**Delivers:** PostgreSQL schema (users, repositories, scans, source_artifacts, scan_events, agent_runs), auth/OAuth skeleton, repository authorization model, scan orchestrator state machine, event append logic.
**Addresses:** VCS account connection, repository authorization, source artifact persistence, scan records.
**Avoids:** Process-local state loss (Pitfall #4), frontend-driven scan truth (Pitfall #17), markdown-as-store (Pitfall #20).

### Phase 2: VCS Ingestion and Event Pipeline
**Rationale:** Extraction agents need artifacts to process; the UI needs events to observe. The ingestion layer proves the VCS adapter pattern and generates the first observable system behavior.
**Delivers:** GitHub adapter (GitLab follows), paginated artifact ingestion, rate-limit handling, SSE event streaming endpoint, frontend scan snapshot + event reducer, basic Agent Orchestration View with React Flow.
**Addresses:** Provider-neutral adapter, initial bounded scan, scan event streaming, orchestration view skeleton.
**Avoids:** Rate limit stalls (Pitfall #9), pagination corruption (Pitfall #10), infrastructure timeout (Pitfall #13), agent-owned provider access (Pitfall #18).

### Phase 3: Extraction Agents and AI Service Boundary
**Rationale:** With artifacts ingested and events flowing, specialist extractors can produce knowledge. AI service boundary design (prompt versioning, structured output, token tracking) must be right from the first extractor.
**Delivers:** AI service layer, first 3-4 extraction agents (PR/MR, Review Comment, Code Analysis, Commit), typed memory candidates, per-agent progress events, token tracking.
**Addresses:** Typed memory extraction, evidence spans, prompt/schema versioning, cost tracking.
**Avoids:** LLM hallucination (Pitfall #2), unbounded token cost (Pitfall #3), monolithic prompt (Pitfall #16), context window overflow (Pitfall #6).

### Phase 4: Memory Reconciliation and Confidence
**Rationale:** Candidates need validation, confidence computation, and deduplication before user exposure. Active-by-default only works with quality gates.
**Delivers:** Candidate validation service, confidence computation with stored reasons, deduplication engine, memory activation logic, evidence store with source health, curation event log.
**Addresses:** Computed confidence, source health indicators, deduplication, active-by-default memories, inline curation.
**Avoids:** Synthetic memory trust collapse (Pitfall #1), active-by-default without gates (Pitfall #19), quadratic dedup (Pitfall #14).

### Phase 5: Dashboard and Search
**Rationale:** Trustworthy memories now exist and can be displayed. The dashboard is the primary user value delivery surface.
**Delivers:** Memory Browser (filters, cards, detail, curation actions), Repository Overview, Decision Timeline, full-text search (pg_trgm), bulk cleanup operations.
**Addresses:** Memory Browser tab, Repository Overview tab, Decision Timeline tab, full-text search, bulk cleanup.
**Avoids:** Event storm overwhelming frontend (Pitfall #23), reconnection gaps (Pitfall #24).

### Phase 6: Architecture Diagrams
**Rationale:** Diagrams depend on structure entities, validated memories, and source artifacts all being stable. Building on Phase 4-5 ensures the graph has real data to visualize.
**Delivers:** Repository structure entity extraction, DiagramGraph schema and validator, deterministic Mermaid compiler, diagram generation AI with retry loop, Mermaid renderer with pan/zoom, node click sidebar.
**Addresses:** Architecture Diagram tab, System Context diagram, Mermaid export, diagram node sidebar.
**Avoids:** Mermaid-as-source-of-truth (Pitfall #15), hallucinated architecture nodes.

### Phase 7: Scale and Polish
**Rationale:** After core loop is validated, add incremental currency, semantic search, additional diagram views, and production observability.
**Delivers:** Incremental scans with cursor tracking, pgvector semantic search, additional diagram views, memory health audits, remaining extraction agents (Issue, Pipeline, Docs/Wiki), Sentry/OpenTelemetry.
**Addresses:** Incremental scans, semantic embeddings, multiple diagram views, memory health dashboard.
**Avoids:** Incremental scan state explosion (Pitfall #21), vector scan performance cliff (Pitfall #12).

### Phase Ordering Rationale

- Trust dependencies drive order: source artifacts before memories, validation before activation, events before UI, structured graph before Mermaid. This prevents the #1 pitfall (synthetic trust collapse).
- Architecture dependencies align: the 7-component architecture maps cleanly to phases 1-6 with each phase completing one major subsystem.
- User value is progressive: Phase 2 gives a working scan observer, Phase 3 produces first memories, Phase 5 delivers the primary product surface. Each phase is independently demoable.
- Risk is front-loaded: the hardest problems (auth, VCS adapters, AI service boundary, confidence computation) are in Phases 1-4. Later phases build on proven patterns.

### Research Flags

Phases likely needing deeper research during planning:
- **Phase 1:** OAuth flow specifics for GitHub App vs OAuth App, GitLab scopes, token encryption patterns. Verify Cloud SQL Postgres 18 extension support.
- **Phase 2:** GitHub/GitLab API pagination semantics, rate-limit behavior differences, SSE through Cloud Run load balancer behavior. Test actual SSE keepalive through production infrastructure.
- **Phase 3:** OpenAI structured output API specifics, optimal extraction prompt patterns, evaluation fixture design. Most novel and least documented area.
- **Phase 4:** Confidence scoring factor weights need tuning through evaluation. Deduplication blocking strategy needs experimentation with real extraction output.

Phases with standard patterns (skip deep research):
- **Phase 5:** Dashboard/search is standard CRUD + filtering + text search. Well-documented patterns with existing stack.
- **Phase 6:** Diagram generation pipeline is well-characterized by GitDiagram source analysis. Mermaid rendering is documented via Context7.
- **Phase 7:** Incremental scanning and pgvector indexing are documented patterns.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | Existing scaffold verified against lockfiles; new additions confirmed via Context7 docs; alternatives analyzed and rejected with rationale |
| Features | HIGH | Derived from detailed PRD, three source-repo analyses, and standard product expectations for the domain |
| Architecture | HIGH | Component boundaries validated by multiple source patterns, published multi-agent research, and standard pipeline architecture |
| Pitfalls | HIGH | Verified against source-repo failures (LORE synthetic trust, bleachAgentBuilder process-local state), published failure taxonomies (MAST), and official API rate-limit docs |

**Overall confidence:** HIGH

The research is unusually thorough because three purpose-built source repository analyses provided concrete implementation lessons rather than abstract recommendations. The existing scaffold already has the right shape, reducing technology-selection risk.

### Gaps to Address

- **Confidence scoring weights:** The rubric is well-reasoned but factor weights (e.g., how much corroboration bonus vs. missing-source penalty) need tuning through real extraction evaluation. Plan for an eval phase within Phase 4.
- **Cloud SQL Postgres 18 + pgvector:** Extension availability must be verified in the target region (europe-west3) before migration depends on it. Fallback: defer pgvector to Phase 7 if unavailable.
- **SSE through Cloud Run Global HTTPS LB:** Published reports indicate throttling. Must test with actual infrastructure during Phase 2. Fallback: polling endpoint.
- **Extraction quality vs. repository characteristics:** Repos with weak PR culture, few reviews, or non-English content may produce low-yield extractions. The PRD addresses this (scan code comments and docs when discussions are sparse) but quality variance needs monitoring.
- **GitLab adapter parity:** Research focused heavily on GitHub. GitLab scope names, pagination patterns, and MR discussion structure need implementation-time validation.
- **Token cost at scale:** Per-scan estimates need calibration against real repositories. The cost gate should be conservative (over-estimate) until calibrated.

## Sources

### Primary (HIGH confidence)
- `/websites/reactflow_dev` -- @xyflow/react import path, controlled API, custom nodes
- `/mermaid-js/mermaid` -- render API, parse/validate, security levels
- `/fastapi/fastapi` -- StreamingResponse for SSE, background task limitations
- `/openai/openai-python` -- async client, structured outputs, Pydantic parsing
- `/websites/sqlalchemy_en_20` -- async sessions, transaction boundaries
- `/pgvector/pgvector-python` -- SQLAlchemy vector columns, HNSW indexes
- GitHub REST API rate limit docs -- 5000/hr, secondary limits, conditional requests
- Local lockfiles and manifests -- verified all existing versions

### Secondary (MEDIUM confidence)
- MAST multi-agent failure taxonomy (arXiv) -- 14 failure modes, 41-86.7% failure rates
- Cloud Run SSE streaming issues (Google Dev discuss) -- load balancer throttling
- Entity resolution at scale patterns -- blocking strategies for deduplication
- pgvector performance benchmarks (Instaclustr) -- HNSW vs IVFFlat scaling

### Tertiary (needs validation during implementation)
- Confidence factor weights -- designed from LORE analysis, untested with real extraction
- GitLab API pagination/scope specifics -- less thoroughly researched than GitHub
- Token cost estimation calibration -- no real repository data yet

---
*Research completed: 2026-05-16*
*Ready for roadmap: yes*
