# Stack Research: Parity-Explore

**Domain:** codebase intelligence, source-backed repository memory, live multi-agent scan orchestration, interactive architecture diagrams  
**Project:** Parity-Explore  
**Researched:** 2026-05-16  
**Confidence:** HIGH for existing repo stack and architectural direction, MEDIUM for proposed package versions that are not yet in lockfiles  

## Executive Recommendation

Keep the existing monorepo stack. The current scaffold already has the right long-term shape for Parity-Explore: React/Vite for a dense product UI, FastAPI for typed APIs and async integration work, PostgreSQL for relational provenance and flexible JSONB payloads, SQLAlchemy/Alembic for migrations, generated OpenAPI for the frontend contract, Docker for local parity, and Cloud Run/Cloud SQL/Terraform for deployment. The roadmap should build real product capability inside these boundaries rather than adopting a new framework or copying source-repo stacks.

Add narrowly: `@xyflow/react` for the live Agent Orchestration View, `mermaid` for diagram rendering and validation support, OpenAI Python SDK behind backend service boundaries, provider-specific VCS adapters wrapped by a common interface, PostgreSQL extensions for `pg_trgm`, `vector`, and likely `btree_gin`, and a durable scan worker loop backed by PostgreSQL tables. Start with SSE for one-way scan event streaming plus REST commands for cancel/retry. Defer WebSockets, Redis, Celery, graph databases, Elasticsearch, Temporal, and separate vector databases until the MVP proves scan quality and concurrency needs.

The central implementation rule is: source artifacts, scan events, candidate memories, confidence factors, diagram graphs, and curation events must be durable before they are rendered. The source repository research repeatedly shows why. GitDiagram's useful lesson is typed graph -> validation -> deterministic Mermaid compile, not raw Mermaid from a model. LORE's useful lesson is source-backed memory and path indexes, not markdown-as-database. The agent graph reference's useful lesson is grouped DAG UI with a sidebar, not process-local state or simulated progress.

## Recommended Stack

### Core Technologies To Keep

| Technology | Local version | Purpose | Recommendation |
|------------|---------------|---------|----------------|
| TypeScript | 6.0.3 in `bun.lock` | Frontend app, API adapters, graph state, UI types | Keep. Define discriminated unions for graph nodes, events, memory cards, and diagram views. Do not use `any`. |
| React | 19.2.5 in `bun.lock` | Browser UI | Keep. Build product screens as app routes in the existing SPA. |
| Vite | 8.0.10 in `bun.lock` | Frontend dev/build | Keep. The product does not need Next.js routing, server components, or API routes. |
| React Router | 7.14.2 in `bun.lock` | SPA route tree | Keep. Add authenticated app routes for repositories, scans, memory browser, diagrams, and timelines. |
| Tailwind CSS | 4.2.4 in `bun.lock` | Styling and tokens | Keep. Use existing tokens from `frontend/src/styles/globals.css` and `docs/DESIGN_SYSTEM.md`. |
| Radix UI / shadcn | `radix-ui` 1.4.3, `shadcn` 4.6.0 in `bun.lock` | Accessible primitives and local component generation | Keep. Use dialogs, dropdowns, tabs, tooltips, scroll areas, checkboxes, selects, and sidebars from this layer. |
| TanStack Query | 5.100.6 in `bun.lock` | Server-state snapshots | Keep. Use for scan snapshots, repositories, memories, diagrams, and source artifacts. Do not use it as the event reducer. |
| Zod | 4.4.1 in `bun.lock` | Frontend env/runtime validation | Keep. Use for client-side event payload narrowing where useful, while backend Pydantic remains authoritative. |
| Python | >=3.13,< 3.14 in `backend/pyproject.toml` | Backend runtime | Keep. It is a strong fit for VCS IO, AI calls, data processing, and FastAPI. |
| FastAPI | 0.136.1 in `backend/uv.lock` | HTTP API, OpenAPI, streaming endpoints | Keep. Add routers under `backend/app/api/v1`, with thin handlers and service-owned use cases. |
| Pydantic | 2.13.4 in `backend/uv.lock` | Settings and schemas | Keep. Use versioned schemas for scan events, candidate memories, source artifacts, diagram graphs, and model outputs. |
| SQLAlchemy async | 2.0.49 in `backend/uv.lock` | ORM and transactional persistence | Keep. Maintain the current async session boundary and explicit Alembic metadata registration. |
| Alembic | 1.18.4 in `backend/uv.lock` | Database migrations | Keep. Every new ORM model must be re-exported so migrations see it. |
| PostgreSQL | 18 local image, `POSTGRES_18` Terraform default | Primary relational, JSONB, search, vector store | Keep as the only durable store for MVP. Enable extensions rather than adding separate stores prematurely. |
| structlog | 25.5.0 in `backend/uv.lock` | Structured backend logs | Keep. Add scan IDs, repository IDs, agent run IDs, provider request IDs, model request IDs, and event IDs. |
| @hey-api/openapi-ts | 0.97.0 in `bun.lock` | Generated frontend API SDK | Keep. Wrap generated calls in `frontend/src/api/*` adapters. |
| @hey-api/client-fetch | 0.13.1 in `bun.lock` | Fetch client for generated API | Keep. Configure auth and request IDs at the client boundary. |
| Bun | >=1.3.13 <2, CI pin 1.3.13 | Frontend package manager | Keep. Add new frontend packages through the root workspace lockfile. |
| uv | CI pin 0.11.8 | Backend dependency manager | Keep. Add Python packages through `backend/pyproject.toml` and `backend/uv.lock`. |
| Terraform | >=1.10.0 | GCP infrastructure | Keep. Extend rather than replacing with another deploy layer. |
| Cloud Run / Cloud SQL | Existing Terraform | Production runtime | Keep. Add a worker service and possibly Pub/Sub/Cloud Tasks later. |

### New Frontend Libraries To Add

| Library | Version status | Purpose | Recommendation |
|---------|----------------|---------|----------------|
| `@xyflow/react` | Not in lockfile. Verify latest before install. Context7 docs confirm current import path. | Live Agent Orchestration View canvas | Add for grouped agent DAG. Use controlled `nodes` and `edges`, custom node types, `Background`, `Controls`, optional `MiniMap`, and `fitView`. |
| `mermaid` | Not in lockfile. Verify latest before install. Context7 docs confirm `initialize`, `parse`, `render`, and `securityLevel` behavior. | Render generated architecture diagrams in browser and support validation helper | Add, but treat Mermaid as renderer/export format. Do not make raw Mermaid the source of truth. |
| `dompurify` | Not in lockfile. Verify latest before install. | Sanitize SVG/HTML if the app inserts rendered Mermaid SVG manually | Add only if rendering code injects SVG strings into the DOM. Prefer deterministic graph compilation and strict/sandbox rendering where possible. |
| `@tanstack/react-virtual` | Not in lockfile. Verify latest before install. | Virtualized event logs, artifact lists, memory lists | Add when the Memory Browser or scan sidebar handles hundreds/thousands of rows. |
| `date-fns` or `Intl` only | Not in lockfile. Verify need before install. | Relative timestamps, timeline formatting | Prefer built-in `Intl` first. Add `date-fns` only if timeline grouping becomes complex. |

### Frontend Libraries Not To Add Yet

| Avoid | Why | Use instead |
|-------|-----|-------------|
| Next.js | The repo already has a working Vite SPA, generated API contract, and Cloud Run frontend. Next would create a rewrite with little MVP benefit. | React 19 + Vite 8 + React Router 7. |
| Old `reactflow` package | The source repo used it, while current docs use `@xyflow/react`. | `@xyflow/react`. |
| Redux Toolkit | Scan orchestration state is route-scoped and can be modeled with a reducer plus TanStack Query snapshots. | React reducer first, Zustand only if cross-route client state grows. |
| Zustand by default | Useful, but not necessary until scan event state is shared across multiple routes. | Local reducer for orchestration route. |
| Heavy charting libraries | MVP needs counters, timeline, graph canvas, and Mermaid diagrams, not analytics dashboards. | CSS, existing UI primitives, React Flow, Mermaid. |
| D3 as graph renderer | Too low-level for the orchestration DAG and redundant with React Flow. | React Flow for live DAG, Mermaid for generated architecture diagrams. |
| Miro/whiteboard-style editors | MVP diagrams are immutable and auto-generated. | Export raw Mermaid for external editing. |

## Frontend Graph And Diagram Stack

### Agent Orchestration View

Use `@xyflow/react` for the live DAG. It is the right level of abstraction for draggable/pannable node UIs with custom node renderers, controlled state, minimap, controls, and fit-to-view behavior. The current source-repo analysis already verified the maintained package path through Context7 as `@xyflow/react`.

Implementation guidance:

| Concern | Recommendation |
|---------|----------------|
| Data source | `GET /api/v1/scans/{scan_id}` returns the durable snapshot. `GET /api/v1/scans/{scan_id}/events` streams typed SSE deltas. |
| State model | TanStack Query owns snapshots. A scan route reducer owns live `agentRunsById`, `nodesById`, `edgesById`, counters, selected node, and event cursor. |
| Node identity | Use stable enum/database IDs. Never parse node IDs by splitting strings. Store `node.data.entityId` and `node.data.kind`. |
| Layout | Use deterministic stage columns for MVP: source inputs -> ingestion -> extraction agents -> structuring/dedupe -> diagrams/indexing. Avoid layout churn during streaming. |
| Node types | `agent_group`, `source`, `normalization`, `output`. Agent nodes show status, counters, confidence buckets, heartbeat, and warnings. |
| Edge types | Static dependency edges plus active animated edges for the selected scan phase. Avoid animating every edge constantly. |
| Sidebar | Right-side inspect panel for inputs, progress, outputs, entities scanned, latest events, errors, and provenance preview. |
| Performance | Do not rebuild all nodes and edges on every event. Update changed node data immutably and preserve viewport/selection. |
| Mobile | Keep graph usable but prioritize list/sidebar fallback for narrow screens. |

Initial visible nodes:

| Node ID | Label | Backend owner |
|---------|-------|---------------|
| `orchestrator` | Extraction Orchestrator | `ScanOrchestrator` |
| `ingestion` | VCS Ingestion | provider adapter + ingestion service |
| `code_analysis` | Code Analysis | repository structure worker |
| `pr_analysis` | PR/MR Analysis | discussion extractor |
| `review_analysis` | Review Comment Analysis | review-rule extractor |
| `issue_analysis` | Issue Analysis | issue/context extractor |
| `commit_analysis` | Commit Analysis | commit/churn extractor |
| `pipeline_analysis` | Pipeline Metadata Analysis | pipeline metadata worker |
| `docs_analysis` | Docs and Wiki Analysis | docs/wiki extractor |
| `memory_structuring` | Memory Structuring | schema normalizer |
| `dedupe_confidence` | Deduplication and Confidence | reconciliation service |
| `diagram_agent` | Diagram Agent | diagram generation service |
| `indexing` | Search and Dashboard Indexing | search/index service |

### Architecture Diagram Renderer

Use Mermaid for rendered repository architecture diagrams, but persist a typed `DiagramGraph` as the source of truth. GitDiagram's strongest pattern is exactly this separation: model produces constrained graph data, validators reject bad references, deterministic compiler emits Mermaid, Mermaid parser/rendering validates the derived artifact.

Implementation guidance:

| Layer | Recommendation |
|-------|----------------|
| Source of truth | PostgreSQL rows for `diagram_views`, `diagram_nodes`, `diagram_edges`, and provenance tables. |
| Intermediate schema | Pydantic `DiagramGraph` with `view_type`, nodes, edges, source refs, memory refs, confidence, relation type, and graph schema version. |
| Mermaid output | Derived text stored with compiler version and graph hash. Recompile when compiler changes. |
| Browser renderer | `mermaid.render()` after controlled initialization. Bind interactions to Parity node selection where possible. |
| Security | Do not trust model-authored click directives. Compile links and click behavior from validated source refs. Use strict/sandbox when rendering untrusted or user-edited Mermaid. Use loose only for trusted, deterministic app-generated diagrams where click behavior is needed. |
| Pan/zoom | Implement fit, zoom, pan, and touch handling around the rendered SVG. GitDiagram's interaction model is worth adapting. |
| Node click | Select node/edge in Parity and open a source/memory detail panel first. VCS navigation is a secondary action. |
| Export | Copy Mermaid and optional PNG export. External edits do not sync back in MVP. |

Supported MVP views should be multi-view-ready even if only one ships first:

| View | Purpose | MVP priority |
|------|---------|--------------|
| System Context | Top-level services, modules, datastores, external systems | First |
| Module Flow | Focused view for important packages/domains | Second |
| Data Flow | Reads/writes/publishes/subscribes relationships | Later MVP if evidence supports it |
| Deployment | Cloud Run, database, queues, external APIs | Later MVP |
| Memory Overlay | Same structural graph with decision/risk badges | After memory attachment works |

Do not add ELK as a separate graph layout dependency for the orchestration view in MVP. Use fixed stage layout for React Flow. For Mermaid architecture diagrams, revisit ELK only if current Mermaid rendering/layout docs and package versions support it cleanly.

## Backend Application Stack

### API Shape

Keep FastAPI as the only public backend API. Add product routers under `backend/app/api/v1` and mount them from the existing router aggregate. Keep routers thin and delegate to services that accept an `AsyncSession`.

Recommended routers:

| Router | Responsibility |
|--------|----------------|
| `auth.py` | OAuth start/callback, current user/session, token revocation |
| `providers.py` | Connected VCS providers and repository listings |
| `repositories.py` | Authorized repositories, source selection, scan depth defaults |
| `scans.py` | Create scans, snapshot scan state, SSE event stream, cancel/retry |
| `memories.py` | Memory browser, filters, detail, inline edit/dismiss/flag/merge |
| `source_artifacts.py` | Source artifact lookup and source health |
| `diagrams.py` | Diagram views, Mermaid export, render error reporting |
| `timeline.py` | Decision timeline query surface |

### Event Streaming

Use Server-Sent Events for MVP, not WebSockets. The PRD only needs server-to-client scan progress, while user commands can be REST calls. Context7 FastAPI docs confirm `StreamingResponse` supports streaming async generators, and the docs also describe SSE reconnection with `Last-Event-ID`, keepalive pings, no-cache headers, and proxy buffering considerations.

Recommended endpoint:

```text
GET /api/v1/scans/{scan_id}
  returns durable scan snapshot, agent runs, counters, latest event cursor

GET /api/v1/scans/{scan_id}/events?after=<event_id>
  returns text/event-stream, replays missed events, then tails new events

POST /api/v1/scans/{scan_id}/cancel
  requests cancellation

POST /api/v1/scans/{scan_id}/agent-runs/{agent_run_id}/retry
  schedules retry when allowed
```

Event envelope:

```text
event_id: UUID or monotonic bigint
scan_id: UUID
agent_run_id: UUID nullable
sequence: bigint
event_type: enum
created_at: timestamptz
payload_schema_version: int
payload: jsonb
source_artifact_id: UUID nullable
correlation_id: UUID
retry_of_event_id: UUID nullable
```

Event types:

```text
scan_created
scan_started
agent_group_queued
agent_group_started
agent_progress
artifact_discovered
artifact_started
artifact_completed
memory_candidate_extracted
memory_validated
memory_deduplicated
diagram_candidate_generated
diagram_validated
diagram_mermaid_compiled
agent_warning
agent_error
agent_retry_scheduled
agent_completed
scan_completed
scan_failed
scan_cancelled
heartbeat
```

### Background Execution And Queueing

Use PostgreSQL-backed durable scan jobs for MVP. Do not add Redis, Celery, Temporal, or a separate queue until the product has real throughput data. This fits the existing Postgres-first architecture and keeps scan state, events, source artifacts, retries, leases, and auditability in one place.

Recommended MVP worker stack:

| Component | Technology | Why |
|-----------|------------|-----|
| Scan job queue | PostgreSQL tables with `FOR UPDATE SKIP LOCKED`, leases, status enums, retry counters | Durable, observable, transactional with source artifacts and events. |
| Worker process | Separate FastAPI-adjacent Python process or Cloud Run service using the same app package | Keeps long scans out of request handlers while reusing settings, models, services, and logging. |
| Event stream | Postgres-backed event log plus SSE endpoint polling or LISTEN/NOTIFY later | Reconnectable and auditable. |
| Scheduling | DB cursors and periodic worker polling for MVP | Simple and enough for low initial concurrency. |
| Later scale | GCP Pub/Sub or Cloud Tasks, possibly Cloud Run Jobs for batch imports | Add when scan volume requires external dispatch. |

Worker lifecycle:

```text
create scan row
create scan plan and agent_run rows
append scan_created
enqueue ingestion run

worker claims next runnable agent_run with lease
append agent_group_started
process authorized artifact batches
persist source artifacts, candidates, events, counters
commit frequently at artifact or batch boundaries
enqueue downstream ready runs
append agent_completed or agent_error
```

Why not Celery now:

- It adds Redis/RabbitMQ, deployment, serialization, retry semantics, and observability before MVP needs them.
- It can split scan truth across systems unless carefully designed.
- The product's trust model benefits from database-first auditability more than queue throughput at this stage.

Why not FastAPI `BackgroundTasks` for scans:

- FastAPI docs position background tasks for small same-process work.
- Repository scans can outlive requests, need retries, cancellation, and reconnect recovery.
- Use background tasks only for small post-response cleanup, never for scan execution.

## VCS Adapter Stack

Build provider adapters around `httpx` first, not high-level provider SDKs. GitHub and GitLab APIs differ enough that a provider-neutral artifact model matters more than exposing SDK object models. `httpx` is already in the backend dev lockfile at 0.28.1; move it to runtime dependencies when VCS adapters are implemented.

Recommended adapter boundary:

```text
VcsProviderAdapter
  provider: github | gitlab
  start_oauth()
  exchange_oauth_code()
  refresh_token_if_needed()
  list_repositories()
  get_repository()
  list_branches()
  list_tree()
  get_file()
  list_pull_requests_or_merge_requests()
  get_pull_request_or_merge_request()
  list_reviews_or_discussions()
  list_issues()
  list_issue_comments()
  list_commits()
  get_commit()
  list_pipeline_runs()
  list_docs_or_wiki_pages()
  build_source_url(source_ref)
```

Adapter implementation choices:

| Area | Recommendation |
|------|----------------|
| HTTP client | Runtime `httpx.AsyncClient` with provider-specific auth, retries, pagination, and rate-limit handling. |
| GitHub auth | GitHub App or OAuth App. Prefer GitHub App for repo-scoped installation permissions if product scope allows it. Verify docs before implementation. |
| GitLab auth | GitLab OAuth application with explicit scopes. Verify GitLab scope names and group/project access behavior before implementation. |
| SDKs | Avoid PyGithub and python-gitlab as core dependencies for MVP. They can hide pagination/rate-limit details and leak provider-specific shapes into services. |
| Raw artifacts | Persist normalized metadata and selected raw/summarized content before extraction. Do not let agents fetch provider data directly. |
| Rate limits | Store provider cursor, response metadata, retry-after, and rate-limit wait state. Surface wait state in scan events. |
| Source links | Use adapter-owned `build_source_url(source_ref)` for GitHub/GitLab instead of hardcoded URLs. |
| Repository clone | Defer full clone unless tree/file APIs are insufficient. For code structure, API tree plus selected file content is enough for first implementation. |

Source artifact normalization:

```text
source_artifacts
  id
  repository_id
  scan_id
  provider
  provider_project_id
  artifact_type
  provider_artifact_id
  provider_iid_or_number
  sha_or_version
  title
  url
  path
  parent_artifact_id
  author_external_id
  created_at_external
  updated_at_external
  content_hash
  metadata_jsonb
  source_health
  last_seen_at
```

## Storage, Search, And Vector Stack

Use PostgreSQL as the single source of truth for MVP. The PRD already chooses PostgreSQL with JSONB, `pg_trgm`, and `pgvector`; the source research reinforces that choice because provenance, confidence, source health, search filters, diagram relationships, and curation events need joins.

### PostgreSQL Extensions

| Extension | Purpose | Recommendation |
|-----------|---------|----------------|
| `pg_trgm` | Fuzzy text search and similarity on summaries, rationales, titles, paths, participants | Enable in first product migration. |
| `vector` | Embedding columns for semantic memory/source retrieval | Enable when embedding storage is added. Requires Cloud SQL extension availability verification for Postgres 18. |
| `btree_gin` | Combined GIN strategies for some composite JSONB/search patterns | Consider when query plans require it. |
| `uuid-ossp` or app UUIDs | IDs | Prefer application-generated UUIDs through Python. Add DB extension only if needed. |

### Core Tables

| Table | Purpose |
|-------|---------|
| `users` | Authenticated Parity users. |
| `vcs_connections` | Provider identity, encrypted tokens, scopes, expiry, revocation state. |
| `repositories` | Authorized repository records, provider IDs, default branch, visibility, scan policy. |
| `repository_authorizations` | Which user authorized which repo and source categories. |
| `scans` | One scan request, source selection, depth, status, started/completed timestamps. |
| `scan_source_cursors` | Per-source incremental cursor and resumability state. |
| `scan_agent_runs` | One row per grouped DAG node per scan. |
| `scan_events` | Append-only typed event log for SSE, replay, audit, diagnostics. |
| `source_artifacts` | Normalized source items from GitHub/GitLab/code/docs/pipelines. |
| `artifact_edges` | Relationships such as PR closes issue, commit belongs to PR, file touched by commit. |
| `repository_structure_entities` | Files, directories, modules, packages, services, external systems. |
| `repository_relationships` | imports, calls, reads, writes, publishes, subscribes, deploys, owns. |
| `memory_candidates` | Raw candidates before validation/dedupe. |
| `memories` | Active, edited, flagged, removed, superseded repository memories. |
| `memory_evidence` | Many-to-many source references with spans and source health. |
| `memory_scope_paths` | Path/module index inspired by LORE's `LORE-INDEX`, but relational. |
| `memory_relations` | duplicates, supersedes, conflicts, corroborates, same topic. |
| `memory_curation_events` | Immutable audit events for dismiss, edit, flag, merge, confirm, supersede. |
| `memory_embeddings` | Embeddings, model, dimensions, content hash, vector column. |
| `diagram_generation_runs` | Model, prompt version, input hash, attempts, cost, failure stage. |
| `diagram_views` | View type, graph schema version, compiler version, Mermaid, status. |
| `diagram_nodes` | Typed graph nodes, confidence, source refs, memory counts. |
| `diagram_edges` | Typed graph edges, relation, confidence. |
| `diagram_node_sources` | Provenance links from nodes to artifacts/memories. |
| `diagram_edge_sources` | Provenance links from edges to artifacts/memories. |
| `diagram_render_events` | Browser/server render failures and diagnostics. |

### Search

Use layered retrieval:

1. Exact relational filters: repo, memory type, status, confidence band, source type, scope path, date range.
2. Trigram/fuzzy search: memory title, summary, rationale, path, source title, participants.
3. Semantic retrieval: pgvector embeddings over memory text and selected evidence snippets.
4. Reranking: source health, confidence, source specificity, scope overlap, recency, curation state.

Do not add Elasticsearch/OpenSearch for MVP. PostgreSQL can cover table-stakes memory search with `pg_trgm`, GIN indexes, relational filters, and vector recall. A separate search engine becomes appropriate only if cross-repo scale, faceting latency, or highlighting requirements exceed Postgres.

### Vector Integration

Use `pgvector` and `pgvector-python` when semantic search lands. Context7 docs confirm SQLAlchemy support through `VECTOR(...)`, distance methods such as cosine/L2 ordering, and HNSW/IVFFlat indexes. The exact package version is not in the lockfile and must be verified before implementation.

Implementation notes:

- Store embedding model, dimensions, input text hash, and source content hash with every vector.
- Keep embeddings separate from the `memories` row so model migrations do not rewrite core records.
- Start with exact cosine ordering for small data. Add HNSW after corpus size and query latency justify it.
- High-confidence memory display must not depend on embedding similarity. Embeddings are recall, not proof.
- Verify Cloud SQL Postgres 18 extension support for `vector` before the first deploy migration.

## LLM And Prompting Stack

Add the OpenAI Python SDK behind backend service boundaries. It is not currently in `backend/pyproject.toml`, so version verification and lockfile update are required before implementation. Context7 docs confirm async clients, streaming helpers, Pydantic-based structured parsing for chat completions, function/tool parsing, and embeddings support.

Recommended boundary:

```text
backend/app/services/ai/
  client.py              # provider config, timeouts, retries, request IDs
  prompts.py             # versioned prompt registry, no ad hoc inline prompts
  schemas.py             # Pydantic model-output contracts
  extraction.py          # candidate memory extraction calls
  diagrams.py            # diagram brief and graph generation calls
  embeddings.py          # embedding generation
  usage.py               # token/cost/accounting records
```

Model integration principles:

| Concern | Recommendation |
|---------|----------------|
| Direct model calls | Only backend services call models. Frontend never calls model APIs. |
| Structured output | Use Pydantic schemas for extraction outputs, confidence factors, source refs, and diagram graphs. |
| Prompt versioning | Store prompt version and schema version on every candidate, diagram run, and event. |
| Inputs | Agents receive provider-neutral artifact bundles, not arbitrary VCS credentials or provider tools. |
| Confidence | LLM proposes evidence factors, but deterministic services compute confidence bands. |
| Source backing | Reject or downgrade outputs whose source refs do not resolve. Never allow missing sources to produce High confidence. |
| Streaming | Stream user-visible progress through scan events, not raw model tokens. |
| Retries | Use SDK/network retries for transient failures, plus scan-level retry metadata for auditability. |
| Cost controls | Estimate selected source counts and prompt sizes before scan. Persist model usage per scan and agent run. |

Do not add LangChain, LlamaIndex, or a general agent framework for MVP. Parity needs controlled extraction pipelines, typed schemas, provenance validation, and audit trails. A broad framework can obscure the exact source and decision boundaries that make the product trustworthy.

## Mermaid Validation And Rendering Stack

Use a validation pipeline with deterministic compilers:

```text
RepositoryStructureMap + Memories + SourceArtifacts
  -> Diagram brief via AI
  -> Typed DiagramGraph via AI
  -> Structural validation
  -> Provenance validation
  -> Confidence/view-budget validation
  -> Deterministic Mermaid compile
  -> Mermaid syntax validation
  -> Persist diagram view
  -> Browser render
  -> Persist render errors if any
```

Validation categories:

| Category | Checks |
|----------|--------|
| Schema | Required fields, stable IDs, enum values, graph version, max node/edge counts. |
| Structure | Unique node IDs, valid group refs, edge endpoints exist, relation type is allowed for node kinds. |
| Provenance | Non-external nodes map to real files/directories/modules/artifacts. Edges have static evidence, memory evidence, or low-confidence inferred status. |
| Source health | Referenced artifacts still resolve or have a known unavailable/deleted/private state. |
| Confidence | High confidence requires explicit evidence or corroboration. Missing source prevents High. |
| Mermaid safety | Compiler escapes labels, prefixes IDs, emits no model-authored scripts or raw click directives. |
| Mermaid syntax | Server-side parse/render validation before the view is marked ready. |
| Browser rendering | Client reports render failures with Mermaid hash, browser, viewport, and error code. |

Implementation placement:

- Keep graph schemas and compilers in backend Python if possible.
- If Mermaid parse/render validation requires Node, make it an explicit helper subsystem invoked by backend workers with timeout, concurrency limit, and structured errors.
- Do not duplicate the same compiler logic in Python and TypeScript. One compiler owns Mermaid output.
- Store Mermaid as a derived artifact. Store typed graph nodes/edges as the durable model.

## Auth And Authorization Stack

Auth is not implemented in the scaffold. Cloud Run services are currently public in Terraform, which is acceptable only for the scaffold. Parity-Explore needs user auth plus provider authorization before any scan.

Recommended MVP auth stack:

| Layer | Recommendation |
|-------|----------------|
| App user auth | Implement first-party backend session/JWT auth or a managed provider, but choose one before product routes. For hackathon MVP, GitHub/GitLab OAuth sign-in can double as identity if product requirements allow it. |
| VCS authorization | Store provider connections with encrypted access/refresh tokens, scopes, expiry, provider account ID, and revocation state. |
| Repository authorization | Explicit per-repository and per-source-category grants before scan creation. |
| Backend enforcement | Every scan/artifact/memory query checks user -> repository authorization. Do not rely on frontend hiding. |
| Token storage | Server-side only. Never store PATs or provider tokens in localStorage. |
| Secrets | Use Secret Manager in production. Use local `.env` only for development. |
| Cloud Run ingress | Replace public backend invoker posture once auth is real, or keep public HTTP with app-layer auth if product deployment requires browser access. |

Python package options:

| Package | Status | Recommendation |
|---------|--------|----------------|
| `authlib` | Not in lockfile. Verify latest and provider docs before install. | Good default for OAuth/OIDC flows if implementing server-owned OAuth. |
| `python-jose` / `pyjwt` | Not in lockfile. Verify latest before install. | Add only if issuing/verifying JWTs directly. |
| Managed auth SDKs | Not in lockfile. | Use only after a product decision. Avoid mixing multiple auth systems. |

Authorization data model should be explicit:

```text
users
vcs_connections
repository_authorizations
repository_authorized_sources
scan_requested_by_user_id
memory_curation_events.actor_user_id
```

## Observability Stack

Keep structlog and add correlation-first observability before adding a vendor. The product's failure modes are long-running and trust-sensitive, so scan-level diagnostics matter more than generic request logs.

### MVP Observability

| Area | Recommendation |
|------|----------------|
| Logs | structlog JSON in production with `request_id`, `scan_id`, `agent_run_id`, `repository_id`, `provider`, `source_artifact_id`, `event_id`, `model_request_id`. |
| Metrics | Start with database counters and structured logs. Add Prometheus/OpenTelemetry only when deployment target has a metrics sink. |
| Traces | Add OpenTelemetry later for provider/model/db spans if scan latency debugging needs it. |
| Error tracking | Add Sentry or equivalent after auth and scan workers exist. It is not necessary for the scaffold phase. |
| Audit | Persist scan events, model usage, curation events, source health changes, and diagram failures in PostgreSQL. |
| Frontend diagnostics | Extend existing browser diagnostics to report diagram render errors and SSE disconnects. |

Recommended future packages, all requiring version verification before implementation:

| Package | Purpose | When to add |
|---------|---------|-------------|
| `sentry-sdk[fastapi]` and frontend Sentry SDK | Error tracking | Add when authenticated product routes and workers ship. |
| OpenTelemetry Python/JS packages | Distributed traces | Add when provider/model latency needs span-level debugging. |
| `prometheus-client` or cloud-native metrics | Metrics | Add when Cloud Run dashboarding needs custom counters. |

Do not use model-provider dashboards as the only observability source. Persist usage and failure metadata in Parity's own database.

## Deployment Implications

The current Terraform deploys frontend, backend, migration job, Cloud SQL, Artifact Registry, Secret Manager, and WIF. Keep that shape, then extend it.

### Cloud Run Topology

| Service | Purpose | Recommendation |
|---------|---------|----------------|
| `frontend` | Static SPA served by nginx | Keep. It calls backend API and streams scan events. |
| `backend` | FastAPI HTTP API and SSE endpoint | Keep. Do not run heavy scans inside request handlers. |
| `worker` | Scan execution, VCS ingestion, extraction, diagram generation, embedding jobs | Add as a separate Cloud Run service or job runner image using the same backend package. |
| `migrate` | Alembic migrations | Keep existing Cloud Run Job. Add extension migrations early. |
| `mermaid-validator` helper | Optional Node validation helper | Prefer in-process package helper only if maintainable. If separate, deploy as worker-internal process, not public service. |

### Database And Extensions

Deployment must verify:

- Cloud SQL supports `POSTGRES_18` in the selected region.
- Cloud SQL supports `pg_trgm` and `vector` for the chosen Postgres version.
- Migrations can run `CREATE EXTENSION IF NOT EXISTS pg_trgm`.
- `vector` extension installation succeeds before embedding migrations land.
- Connection pool settings are safe across backend plus worker instances.

### Networking And Runtime

| Concern | Recommendation |
|---------|----------------|
| SSE through Cloud Run | Verify timeout and buffering behavior with long scans. Emit heartbeats. Provide polling fallback. |
| Worker scale | Start with low max instances and DB leases. Increase only after rate-limit and model-cost controls exist. |
| Provider webhooks | Defer. Use manual and scheduled incremental scans first unless PRD demands live webhooks. |
| Secrets | Store provider client secrets, model API keys, encryption key material, and database URL in Secret Manager. |
| Token encryption | Add application-level encrypted token storage before OAuth launch. |
| CORS | Keep explicit origins. Do not use wildcard once auth ships. |

## Development And Verification Tools

Keep the existing gates:

| Tool | Local version | Purpose |
|------|---------------|---------|
| Biome | 2.4.13 in `bun.lock` | Frontend lint/format. |
| Ruff | 0.15.13 in `backend/uv.lock` | Backend lint/format. |
| Pyright | 1.1.409 in `backend/uv.lock` | Backend type checking. |
| Vitest | 4.1.5 in `bun.lock` | Frontend tests. |
| Testing Library React | 16.3.2 in `bun.lock` | Component tests. |
| pytest | 9.0.3 in `backend/uv.lock` | Backend tests. |
| pytest-asyncio | 1.3.0 in `backend/uv.lock` | Async backend tests. |
| Docker Buildx bake | Existing `docker-bake.hcl` | CI-equivalent image builds. |

Add targeted test helpers rather than broad frameworks:

- Backend fixtures for provider artifacts, extraction bundles, source health, confidence scoring, dedupe, and diagram validation.
- Frontend reducer tests for SSE event application and reconnect.
- React Flow component tests for node selection/sidebar behavior.
- Mermaid compiler fixtures with reserved IDs, unsafe labels, missing refs, too-large graphs, invalid edges, and source-missing nodes.
- Contract tests that regenerate OpenAPI after adding product routers.

Use existing repo commands:

```bash
make gen-api
make typecheck
make test
make precommit
```

## Installation Plan

Exact versions for new dependencies should be verified immediately before implementation. The commands below show intended package placement, not final pins.

```bash
# Frontend graph and diagram rendering
bun add --cwd frontend @xyflow/react mermaid

# Add only if SVG insertion/sanitization is needed
bun add --cwd frontend dompurify
bun add --cwd frontend -d @types/dompurify

# Add only when virtualized lists become necessary
bun add --cwd frontend @tanstack/react-virtual

# Backend AI and vector/search support
uv add --project backend openai pgvector httpx authlib

# Optional later observability
uv add --project backend sentry-sdk opentelemetry-api opentelemetry-sdk
```

After dependency changes:

```bash
make gen-api
make typecheck
make test
make precommit
```

## Alternatives Considered

| Category | Recommended | Alternative | Why not now |
|----------|-------------|-------------|-------------|
| Frontend framework | React + Vite | Next.js | Existing SPA and Cloud Run frontend already fit the product; Next adds migration cost. |
| Orchestration graph | `@xyflow/react` | Mermaid-only DAG | Live agent state needs custom nodes, sidebars, counters, selection, and frequent updates. |
| Architecture diagrams | Typed graph + Mermaid renderer | LLM emits raw Mermaid | Raw Mermaid is fragile and hard to validate for provenance, confidence, and source links. |
| Event streaming | SSE + REST commands | WebSocket | MVP is mostly server-to-client progress; SSE is simpler and reconnectable. |
| Background jobs | PostgreSQL-backed leases | Celery + Redis/RabbitMQ | Extra infrastructure before throughput is known. |
| Search | Postgres `pg_trgm` + filters | Elasticsearch/OpenSearch | Operational overhead is not justified for single-repo MVP. |
| Vector search | pgvector | Pinecone/Weaviate/Qdrant | Co-located data and joins matter more than specialized vector scale right now. |
| Relationship traversal | Relational tables | Neo4j/FalkorDB | MVP relationship depth is manageable with Postgres. Add graph DB only if traversal dominates. |
| VCS clients | `httpx` adapters | PyGithub/python-gitlab everywhere | Handwritten adapters keep provider-neutral artifacts and rate-limit handling explicit. |
| Agent framework | Service-owned workers + Pydantic schemas | LangChain/LlamaIndex/OpenAI Agents SDK | Product needs deterministic provenance and audit. Frameworks can come later for specific workflows. |
| Auth | Server-owned OAuth/session model | Browser PAT/localStorage | Local token storage undermines explicit, revocable repo authorization. |

## What Not To Add

| Avoid | Why | Use instead |
|-------|-----|-------------|
| Markdown or wiki pages as the canonical memory store | LORE shows this causes fragile parsing and weak provenance. | PostgreSQL tables plus markdown export. |
| Object storage as canonical diagram state | GitDiagram's R2 artifact pattern is not queryable enough for source-linked memories. | Relational graph tables plus derived Mermaid. |
| One monolithic architecture diagram | PRD explicitly wants multiple useful views, not one infinite-zoom diagram. | View-specific graph schemas and compilers. |
| One node per PR/file/comment in orchestration UI | Large repos become unreadable. | Group by agent type with artifact detail in sidebar. |
| Model-authored click links | Unsafe and provider-locked. | Compile interactions from validated `source_ref`s. |
| Process-local worker/session dictionaries | Workers restart and scans need replay. | Durable Postgres rows and leases. |
| Simulated scan progress | Product trust depends on real transparency. | Persisted scan events and heartbeats. |
| Direct generated SDK imports from pages | Generated names churn when OpenAPI changes. | Stable adapters in `frontend/src/api`. |
| Business logic in FastAPI routers | Hard to test and maintain. | Service layer functions with typed sessions and schemas. |
| Silent scanning | Violates core trust requirement. | Explicit repo and source-category authorization. |

## Version Verification Needed Before Implementation

The following technologies are recommended but not yet present in local lockfiles. Verify current docs and versions immediately before adding them:

| Technology | Why verification is needed |
|------------|---------------------------|
| `@xyflow/react` | Confirm current major version, React 19 peer support, SSR/browser CSS import behavior, and controlled update guidance. |
| `mermaid` | Confirm current major version, parse/render API, security-level behavior, ELK/layout support, and server-side validation constraints. |
| `dompurify` | Confirm TypeScript type package state and SVG sanitization behavior if manual SVG insertion is used. |
| OpenAI Python SDK | Confirm current async Responses/structured-output/embeddings APIs, model names, retry defaults, and streaming semantics. |
| `pgvector` Python package | Confirm SQLAlchemy async compatibility, vector type import path, index DDL syntax, and dimension handling. |
| Cloud SQL `vector` extension | Confirm availability for `POSTGRES_18` in `europe-west3` before migrations depend on it. |
| `authlib` | Confirm OAuth client APIs, PKCE support, GitHub/GitLab examples, token refresh behavior, and Python 3.13 compatibility. |
| GitHub App/OAuth docs | Confirm required scopes, installation token flow, repository permission granularity, and rate-limit behavior. |
| GitLab OAuth docs | Confirm scopes for API, read repository, read API, wiki, issues, MRs, and pipeline metadata. |
| SSE in FastAPI | The local FastAPI version is 0.136.1. Verify whether native SSE helpers are present or whether plain `StreamingResponse` is the cleanest path. |
| Observability packages | Confirm versions after deciding on Sentry/OpenTelemetry/metrics vendor. |

## Source-Inspired Implementation Rules

| Research source | Keep | Change for Parity |
|-----------------|------|-------------------|
| GitDiagram | Two-pass diagram brief -> graph generation, graph validation, deterministic Mermaid compile, syntax validation, render-error persistence | Replace file-tree-only inputs with persisted structure, memories, source artifacts, confidence, and multiple views. |
| LORE | Lifecycle thinking, source-backed memories, path-to-memory index, decision/noise rubric, health audits, curation actions | Replace wiki/comment storage with PostgreSQL, strict source health, computed confidence, and provider-neutral artifacts. |
| Agent graph reference | Grouped graph canvas, agent/tool distinction, selected-node sidebar, config/schema validation vocabulary | Replace old `reactflow` package, process-local state, simulated progress, and weak `any` typing. |

## Sources

Local sources:

- `.planning/PROJECT.md` - product constraints, active requirements, stack boundaries, key decisions.
- `docs/PRD-PARITY-EXPLORE-1.md` - MVP scope, multi-agent architecture, VCS abstraction, storage choices, risks, open questions.
- `.planning/codebase/STACK.md` - current local versions and scaffold stack.
- `.planning/codebase/ARCHITECTURE.md` - current component boundaries, generated API flow, extension points, anti-patterns.
- `.planning/research/source-repos/GITDIAGRAM.md` - typed graph, Mermaid compile/validate, diagram UX lessons.
- `.planning/research/source-repos/INSTITUTIONAL_MEMORY.md` - source-backed memory, curation, confidence, path index, trust pitfalls.
- `.planning/research/source-repos/AGENT_GRAPH.md` - grouped orchestration DAG, sidebar, event model, React Flow recommendation.
- `.codex/get-shit-done/templates/research-project/STACK.md` - expected stack research format.
- Local lockfiles and manifests: `bun.lock`, `frontend/package.json`, `shared/package.json`, `backend/pyproject.toml`, `backend/uv.lock`, `docker-compose.yml`, `infra/terraform/versions.tf`, `infra/terraform/variables.tf`.

Context7 sources:

- `/websites/reactflow_dev` - current `@xyflow/react` import path, controlled nodes/edges, custom nodes, `Background`, `MiniMap`, `Controls`, `fitView`.
- `/mermaid-js/mermaid` - Mermaid initialization, render API, parse/render behavior, click interactions, security levels.
- `/fastapi/fastapi` - `StreamingResponse`, SSE/reconnect concepts, background task caveat for heavy work.
- `/openai/openai-python` - async client, streaming, Pydantic structured parsing, embeddings and direct API-layer guidance.
- `/websites/sqlalchemy_en_20` - SQLAlchemy 2 async sessions and explicit transaction boundaries.
- `/pgvector/pgvector-python` - SQLAlchemy vector columns, distance queries, HNSW/IVFFlat index patterns.

---
*Stack research for: Parity-Explore*
*Researched: 2026-05-16*
