# Architecture Research: Codebase Intelligence Platform

**Project:** Parity-Explore
**Domain:** Repository memory extraction, multi-agent knowledge pipeline, source-backed institutional intelligence
**Researched:** 2026-05-16
**Overall Confidence:** HIGH for component boundaries and data flow; MEDIUM for scaling patterns (untested at target load)

## System Components

### Component Map

Parity-Explore decomposes into seven major subsystems, each with distinct responsibilities and clear ownership boundaries.

```
+-------------------+     +------------------+     +-------------------+
|   Auth & Access   |---->|  VCS Provider    |---->|  Source Artifact  |
|   Management      |     |  Abstraction     |     |  Store            |
+-------------------+     +------------------+     +-------------------+
                                                          |
                                                          v
+-------------------+     +------------------+     +-------------------+
|   Scan            |<----|  Worker          |<----|  Extraction       |
|   Orchestrator    |     |  Execution       |     |  Agents           |
+-------------------+     +------------------+     +-------------------+
        |                                                 |
        v                                                 v
+-------------------+     +------------------+     +-------------------+
|   Event Stream    |---->|  Frontend        |     |  Memory           |
|   (SSE)           |     |  Application     |     |  Reconciliation   |
+-------------------+     +------------------+     +-------------------+
                                                          |
                                                          v
                          +------------------+     +-------------------+
                          |  Diagram         |<----|  Memory Store     |
                          |  Generation      |     |  & Search         |
                          +------------------+     +-------------------+
```

### 1. Auth and Access Management

**Responsibility:** User identity, VCS provider connections, repository authorization, scope enforcement.

| Subcomponent | Purpose |
|---|---|
| OAuth flow handler | GitHub/GitLab OAuth initiation, callback, token exchange |
| Token vault | Encrypted access/refresh tokens, expiry tracking, revocation |
| Repository authorization | Explicit per-repo per-source-type grants |
| Access enforcement | Every query checks user -> repo -> source authorization chain |

**Key boundary:** No downstream component accesses a VCS provider without passing through a verified authorization check first. Authorization failures are structural scan blockers, not soft warnings.

### 2. VCS Provider Abstraction Layer

**Responsibility:** Translates GitHub and GitLab APIs into a provider-neutral artifact model. Owns pagination, rate limiting, retries, and cursor management.

| Subcomponent | Purpose |
|---|---|
| `GitHubAdapter` | GitHub REST/GraphQL API integration |
| `GitLabAdapter` | GitLab REST API integration |
| `ProviderRouter` | Dispatches to correct adapter based on repository record |
| Rate limiter | Tracks remaining capacity, retry-after headers, wait state |
| Paginator | Handles per-provider pagination patterns |
| Source URL builder | Constructs provider-neutral source links for artifacts |

**Key boundary:** Adapters return normalized `SourceArtifact` records. Extraction agents never call VCS APIs directly. All provider-specific logic stays inside adapters.

**Interface contract:**
```
VcsProviderAdapter
  list_repositories() -> List[RepoSummary]
  get_repository(repo_id) -> RepoDetail
  list_tree(repo_id, ref) -> List[TreeEntry]
  get_file_content(repo_id, path, ref) -> FileContent
  list_pull_requests(repo_id, since, cursor) -> Page[PullRequest]
  get_pull_request(repo_id, number) -> PullRequestDetail
  list_reviews(repo_id, pr_number) -> List[ReviewComment]
  list_issues(repo_id, since, cursor) -> Page[Issue]
  list_issue_comments(repo_id, issue_number) -> List[Comment]
  list_commits(repo_id, since, cursor) -> Page[Commit]
  get_commit_diff(repo_id, sha) -> CommitDiff
  list_pipelines(repo_id, since, cursor) -> Page[Pipeline]
  list_docs_pages(repo_id) -> List[DocPage]
  build_source_url(source_ref) -> str
```

### 3. Source Artifact Store

**Responsibility:** Persists every VCS artifact that extraction agents may reference. Provides content hashing, deduplication keys, and source health tracking.

| Subcomponent | Purpose |
|---|---|
| Artifact persistence | Stores normalized metadata, provider IDs, content hashes |
| Content cache | Optional raw/summarized content for extraction input |
| Source health tracker | Monitors resolution status of referenced artifacts |
| Artifact edge graph | PR closes issue, commit in PR, file in commit relationships |

**Key boundary:** A memory that references a source artifact must reference a persisted record with a resolvable provider ID, not just a URL string.

### 4. Scan Orchestrator

**Responsibility:** Owns the scan lifecycle state machine. Creates scan plans, schedules agent runs, tracks completion/failure, manages cancellation and retry.

| Subcomponent | Purpose |
|---|---|
| Scan planner | Computes agent DAG from selected sources and scan depth |
| Agent run scheduler | Enqueues runs when dependencies are satisfied |
| State machine | Manages transitions: pending -> planning -> running -> completed/failed/cancelled |
| Lease manager | Claims and extends worker leases with deadlock protection |
| Event emitter | Appends typed events to the scan event log |
| Counter aggregator | Maintains materialized counters per scan and per agent |

**State machine:**
```
Scan: pending -> planning -> running -> cancelling -> completed | failed | cancelled
AgentRun: queued -> running -> waiting -> retrying -> completed | errored | skipped | cancelled
Artifact: discovered -> queued -> processing -> processed | failed | skipped
```

**Key boundary:** The orchestrator is the single authority on scan state. The frontend observes state through events and snapshots. Workers report progress through the event system. No component infers scan truth from local state.

### 5. Worker Execution and Extraction Agents

**Responsibility:** Executes specialist extraction work against provider-neutral artifact bundles. Each worker claims an agent run, processes authorized artifacts, produces typed candidates, and reports progress.

| Subcomponent | Purpose |
|---|---|
| Worker process | Claims runnable agent runs with `FOR UPDATE SKIP LOCKED` |
| Artifact bundle builder | Assembles provider-neutral input packs for each agent |
| Specialist agents | Code Analysis, PR/MR Analysis, Review Comment, Issue, Commit, Pipeline, Docs/Wiki |
| AI service boundary | Manages model calls, structured output parsing, prompt versioning |
| Schema validator | Validates agent outputs against versioned Pydantic schemas |
| Event reporter | Emits progress, candidate, warning, and error events |

**Agent types and their extraction targets:**

| Agent | Input Sources | Output Types |
|---|---|---|
| Code Analysis | Repository tree, file content, dependency files | Architecture Constraint, Pattern, Convention, Ownership Note |
| PR/MR Analysis | PR metadata, descriptions, diffs, linked issues | Decision, Rejected Approach, Bug Lesson, Risk |
| Review Comment Analysis | Review comments, approvals, change requests | Review Rule, Convention, Pattern, Anti-Pattern |
| Issue Analysis | Issues, labels, linked PRs, discussions | Decision, Risk, Bug Lesson, Rejected Approach |
| Commit Analysis | Commit messages, touched files, churn | Pattern, Convention, Bug Lesson |
| Pipeline Metadata | CI/CD jobs, failure patterns, config changes | Pipeline Lesson, Convention, Risk |
| Docs/Wiki Analysis | Markdown docs, wiki pages, release notes | Decision, Architecture Constraint, Convention |

**Key boundary:** Agents receive pre-assembled bundles, not provider credentials. They cannot expand their scope beyond what the orchestrator authorized. They produce typed candidates, not final memories.

### 6. Memory Reconciliation and Store

**Responsibility:** Validates candidates, computes confidence, deduplicates, manages relations, handles curation, and serves search/retrieval.

| Subcomponent | Purpose |
|---|---|
| Candidate validator | Schema check, source reference resolution, evidence quality |
| Confidence computer | Scored model with deterministic factors and stored reasons |
| Deduplication engine | Deterministic keys + semantic similarity detection |
| Relation manager | depends_on, supersedes, conflicts_with, corroborates, duplicates |
| Curation handler | Immutable audit events for dismiss, edit, flag, merge, confirm, supersede |
| Memory store | Active/flagged/removed/superseded records with JSONB payloads |
| Evidence store | Many-to-many source links with spans, health, and provider URLs |
| Scope index | Path/module-to-memory index for targeted retrieval |
| Search service | pg_trgm fuzzy + relational filters + pgvector semantic |
| Embedding service | Generates and stores vector embeddings for memory text |

**Confidence computation model:**
```
base_score = signal_strength(extraction_signal)
+ source_resolution_bonus (sources resolve and are healthy)
+ corroboration_bonus (code + discussion agreement)
+ repeated_review_bonus (same feedback seen multiple times)
+ human_confirmation_bonus (user confirmed/edited)
- missing_source_penalty (primary source unresolvable)
- stale_source_penalty (source older than threshold without reconfirmation)
- weak_scope_penalty (scope too broad or unresolvable)
- synthetic_penalty (imported/demo data without real provenance)
-> confidence_band: LOW | MEDIUM | HIGH
```

**Key boundary:** Confidence is computed by deterministic service logic, not by LLM assertion. An LLM can propose confidence factors, but the reconciliation service assigns the final band with stored reason components.

### 7. Diagram Generation

**Responsibility:** Produces source-validated, multi-view architecture diagrams from structured repository data and extracted memories.

| Subcomponent | Purpose |
|---|---|
| Evidence pack builder | Assembles structure map + memories + source artifacts for prompts |
| Diagram brief generator | AI produces a textual architectural summary before graph creation |
| Graph generator | AI produces typed `DiagramGraph` with nodes, edges, groups |
| Graph validator | Checks IDs, groups, endpoints, source refs, confidence, view budgets |
| Mermaid compiler | Deterministic graph-to-Mermaid translation per view type |
| Mermaid syntax validator | Server-side parse/render verification |
| Retry loop | Feeds validation feedback back to graph generator |
| Render event tracker | Persists browser-side render failures for diagnostics |

**View types (multi-view-ready schema, single view for MVP):**
- System Context (MVP first): top-level services, modules, datastores, external systems
- Module Flow: package/domain-level dependencies
- Data Flow: reads/writes/publishes/subscribes
- Deployment: infrastructure topology
- Memory Overlay: structural graph with decision/risk badges

**Key boundary:** Mermaid is a compiled artifact, not the source of truth. The `DiagramGraph` with typed nodes, edges, source refs, and confidence is the canonical model.

---

## Data Flow

### Primary Scan Data Flow

```
User -> [Auth] -> Authorize repository + select sources + set depth
                         |
                         v
[Scan Orchestrator] -> Create scan plan -> Create agent_run records
                         |
                         v
[Scan Orchestrator] -> Enqueue ingestion run
                         |
                         v
[Worker] claims ingestion run
     |
     v
[VCS Adapter] -> Paginate artifacts -> Persist to [Source Artifact Store]
     |                                       |
     v                                       v
Emit: artifact_discovered events      Raw source artifacts (PRs, issues, commits,
     |                                 files, docs, pipelines) with metadata,
     v                                 content hashes, and provider IDs
[Worker] marks ingestion complete
     |
     v
[Scan Orchestrator] -> Enqueue extraction agent runs
     |
     +----> [Code Analysis Worker]         ---|
     +----> [PR/MR Analysis Worker]        ---|
     +----> [Review Comment Worker]        ---|--> Each produces typed
     +----> [Issue Analysis Worker]        ---|    memory candidates with
     +----> [Commit Analysis Worker]       ---|    source artifact references
     +----> [Pipeline Metadata Worker]     ---|
     +----> [Docs/Wiki Worker]             ---|
                                               |
                                               v
                              [Memory Reconciliation]
                                     |
                    +----------------+----------------+
                    |                |                |
                    v                v                v
              Validate        Deduplicate       Compute
              sources         candidates        confidence
                    |                |                |
                    +----------------+----------------+
                                     |
                                     v
                          [Memory Store] -> Active memories
                                     |
                                     v
                    +----------------+----------------+
                    |                |                |
                    v                v                v
              Index for        Generate          Emit
              search           diagrams           scan_completed
```

### Event Streaming Data Flow

```
[Backend Workers] -> Append typed events to scan_events table
                          |
                          v
[SSE Endpoint] <- GET /api/v1/scans/{scan_id}/events?after=<cursor>
     |
     | text/event-stream
     v
[Frontend Reducer] -> Apply delta to local scan state
     |
     +-> Update agent run statuses
     +-> Update counters
     +-> Update selected node sidebar
     +-> Show candidate memories as they arrive
     +-> Detect terminal state and close stream
```

### Reconnection Flow

```
Browser disconnect / refresh / tab switch
     |
     v
[Frontend] -> GET /api/v1/scans/{scan_id} (full snapshot)
     |              -> scan, agent_runs, counters, latest_event_cursor
     v
[Frontend] -> GET /api/v1/scans/{scan_id}/events?after=<last_known_cursor>
     |              -> replays missed events, then streams new ones
     v
[Reducer] -> Reconcile snapshot + replayed events -> consistent state
```

### Memory Retrieval Data Flow

```
User query (filter + text + semantic)
     |
     v
[Search Service]
     |
     +-> Relational filters: repo, type, status, confidence, source health, date
     +-> pg_trgm: fuzzy match on title, summary, rationale, paths
     +-> pgvector: semantic recall on memory text embeddings
     |
     v
[Reranker]
     +-> Source health weight
     +-> Confidence weight
     +-> Scope overlap with query context
     +-> Recency weight
     +-> Source type specificity
     |
     v
Ranked memory results with retrieval explanation
```

### Diagram Generation Data Flow

```
[Scan completed] -> [Diagram Agent enqueued]
     |
     v
[Evidence Pack Builder]
     +-> Repository structure entities
     +-> Dependency relationships
     +-> Active high-confidence memories
     +-> Source artifact references
     |
     v
[AI: Diagram Brief] -> Textual architecture summary
     |
     v
[AI: Structured Graph] -> DiagramGraph (nodes, edges, groups, source_refs)
     |
     v
[Graph Validator]
     +-> Schema validation (IDs, types, limits)
     +-> Structural validation (edges reference valid nodes)
     +-> Provenance validation (nodes map to real source entities)
     +-> Confidence validation (ungrounded nodes flagged)
     |
     +--> [FAIL] -> Feed validation feedback back to AI, retry (max 3 attempts)
     |
     +--> [PASS] ->
          |
          v
     [Mermaid Compiler] -> Deterministic graph-to-Mermaid translation
          |
          v
     [Mermaid Syntax Validator] -> Parse/render check
          |
          +--> [FAIL] -> Persist failure, retry with different graph
          |
          +--> [PASS] -> Persist diagram view (graph + Mermaid + metadata)
```

---

## Integration Patterns

### Pattern 1: Event Envelope as Universal Contract

Every component communicates state changes through a typed event envelope persisted in the `scan_events` table.

```
ScanEvent {
  event_id: UUID
  scan_id: UUID
  agent_run_id: UUID | null
  sequence: bigint (monotonic per scan)
  event_type: ScanEventType (enum)
  created_at: timestamptz
  payload_schema_version: int
  payload: jsonb
  source_artifact_id: UUID | null
  correlation_id: UUID
  retry_of_event_id: UUID | null
}
```

**Why this pattern:** Events become the single integration seam. SSE reads events. The frontend reducer applies events. Audit/replay uses events. Worker progress is events. Reconnection is "give me events after X." No separate pub/sub infrastructure needed for MVP.

### Pattern 2: Snapshot + Delta for Client State

The frontend never constructs truth from scratch. It receives a durable snapshot (full scan state at request time), then applies streamed deltas.

- **Snapshot:** `GET /api/v1/scans/{scan_id}` returns scan record, all agent_run records, current counters, and the latest event cursor.
- **Delta:** SSE stream after the snapshot cursor. Each event includes enough context to update one piece of state.
- **Reconnect:** Re-fetch snapshot, resume stream from last known cursor.

**Why this pattern:** Prevents divergence between server and client state. Workers can restart, browsers can disconnect, and the system reconverges without full replay.

### Pattern 3: Provider-Neutral Artifact Bundles

Extraction agents receive pre-assembled, normalized bundles instead of direct provider access.

```
ExtractionBundle {
  scan_id: UUID
  agent_type: AgentType
  artifacts: List[NormalizedArtifact]
  repository_context: RepositoryContext
  previous_memories: List[ExistingMemory]  // for dedup awareness
  extraction_config: ExtractionConfig      // depth, rubric, schema version
}
```

**Why this pattern:** Authorization is enforced once at ingestion. Rate limiting is centralized. Agents cannot expand scope. Bundles are reproducible for testing and evaluation.

### Pattern 4: AI Proposes, Deterministic System Commits

LLM-powered agents produce candidates with proposed evidence, confidence factors, and source references. Deterministic backend services validate, score, persist, and activate.

```
Agent output -> Schema validation -> Source reference resolution ->
  Confidence computation -> Deduplication check -> Relation detection ->
    Persistence -> Activation (if passes all gates)
```

**Why this pattern:** Trust requires auditability. If an LLM can unilaterally create High-confidence active memories from unresolvable sources, the product's core value collapses. Deterministic validation gates prevent this.

### Pattern 5: Database-First Durability

Every important state transition writes to PostgreSQL before being observable by other components.

- Scan created -> row exists before workers start
- Agent run scheduled -> row exists before worker claims it
- Event emitted -> row exists before SSE delivers it
- Memory activated -> row exists before search indexes it

**Why this pattern:** Workers restart. Browsers disconnect. SSE connections drop. The database is the crash-recovery boundary. Process-local state is ephemeral and derivative.

### Pattern 6: Lease-Based Worker Claims

Workers claim agent runs using `SELECT ... FOR UPDATE SKIP LOCKED` with a lease timestamp and owner ID.

```
claim_agent_run(worker_id):
  SELECT id FROM scan_agent_runs
  WHERE status = 'queued'
    AND scan_id IN (SELECT id FROM scans WHERE status = 'running')
  ORDER BY priority, created_at
  FOR UPDATE SKIP LOCKED
  LIMIT 1

  UPDATE scan_agent_runs
  SET status = 'running', claimed_by = worker_id, claimed_at = now(),
      lease_expires_at = now() + interval '5 minutes'
  WHERE id = claimed_run_id

  RETURN claimed_run_id
```

**Why this pattern:** No separate queue infrastructure for MVP. Durable, observable, transactional with the rest of scan state. Failed workers release leases on timeout. Orchestrator can detect stuck runs from stale leases.

---

## Multi-Agent Pipeline Architecture

### Orchestration Topology: Hub-and-Spoke with DAG Scheduling

Parity uses a **hub-and-spoke** orchestration model where the Scan Orchestrator is the central coordinator. It does not use a mesh or swarm because:

- Scan state must be authoritative and consistent (no distributed consensus needed)
- Worker agents do not need to communicate with each other directly
- The DAG is known at scan planning time (not emergent)
- Trust requires one authority on state transitions

### DAG Structure

The extraction DAG has three waves with clear dependency edges:

```
Wave 1: Ingestion
  [VCS Ingestion] -> produces source_artifacts

Wave 2: Extraction (parallel within wave)
  [Code Analysis]      --|
  [PR/MR Analysis]     --|
  [Review Comment]     --|--> all read from source_artifacts
  [Issue Analysis]     --|    all produce memory_candidates
  [Commit Analysis]    --|
  [Pipeline Metadata]  --|
  [Docs/Wiki Analysis] --|

Wave 3: Normalization and Output (sequential dependencies within wave)
  [Memory Structuring] -> validates and normalizes candidates
      |
      v
  [Deduplication & Confidence] -> merges, relates, scores
      |
      v
  [Diagram Agent] -> generates architecture views
      |
      v
  [Search Indexing] -> updates text/vector indexes
```

Wave 2 agents run in parallel because they operate on independent artifact subsets. Wave 3 stages are sequential because each depends on the prior stage's output.

### Agent Run Lifecycle

```
                  +-> running -> completed
                  |       |
queued -> claimed-+       +-> retrying -> running (bounded retries)
                  |       |
                  |       +-> errored (exhausted retries or fatal)
                  |
                  +-> skipped (no applicable artifacts)
                  |
                  +-> cancelled (scan cancelled)
```

### Error Handling Patterns

| Failure Type | Detection | Response | Impact |
|---|---|---|---|
| Transient provider error (rate limit, 5xx) | HTTP status or exception | Exponential backoff with bounded retries | Agent pauses, emits warning event |
| Single artifact failure (malformed content) | Extraction exception on one item | Skip artifact, emit artifact_failed event | Other artifacts continue |
| Model call failure (timeout, invalid response) | SDK exception or schema validation fail | Retry with backoff, different prompt variant | Agent retries bounded times |
| Authorization revoked | 401/403 from provider | Fail agent run, emit authorization_failed | Scan fails if ingestion affected |
| Worker crash | Lease expires without heartbeat | Orchestrator detects stale lease, re-enqueues | Another worker picks up |
| Schema validation failure | Pydantic validation on agent output | Discard invalid candidate, emit warning | Valid candidates still persist |
| Source reference unresolvable | Source health check fails | Downgrade confidence, mark source_missing | Memory still created at lower confidence |

### Heartbeat and Liveness

Workers extend their lease periodically during processing. The orchestrator monitors lease freshness:

- **Healthy:** lease_expires_at is in the future, events arriving
- **Slow:** no events for > 60 seconds but lease still valid (surface in UI as "processing...")
- **Stuck:** lease_expires_at has passed without completion (re-enqueue)
- **Rate-limited:** explicit rate_limit_wait event with expected resume time

The frontend shows these states so users distinguish slow work from dead work.

### Idempotency Requirements

Re-processing an artifact must not create duplicate memories. Idempotency keys:

```
Candidate dedup key = (
  scan_id,
  agent_type,
  source_artifact_id,
  memory_type,
  normalized_scope_path,
  content_hash(summary + rationale)
)
```

If a worker crashes and replays, the dedup key prevents duplicate candidates. The reconciliation stage handles cross-agent semantic duplicates.

---

## Build Order Recommendations

Based on dependency analysis, the following build order minimizes blocked work and maximizes incremental value.

### Phase 1: Foundation (builds trust substrate)

**Build first because everything else depends on it.**

| Component | Why First | Blocks |
|---|---|---|
| PostgreSQL schema (scans, source_artifacts, scan_events, agent_runs) | All state depends on persistence | Everything |
| VCS Provider Adapter (GitHub first, then GitLab) | Cannot ingest without provider access | Ingestion, extraction |
| Auth and repository authorization | Cannot scan without authorization | Scan creation |
| Scan Orchestrator state machine | Cannot coordinate without lifecycle management | Worker execution |
| Scan event model and append logic | Cannot stream without events | SSE, frontend |
| Source artifact persistence | Cannot reference sources without records | Extraction, memories |

### Phase 2: Ingestion + Event Pipeline (makes system observable)

**Build second because extraction agents need artifacts and the UI needs events.**

| Component | Why Second | Blocks |
|---|---|---|
| Ingestion worker (claims run, paginates VCS, persists artifacts) | Produces the data extraction needs | Extraction agents |
| SSE event streaming endpoint | Frontend needs real progress | Orchestration UI |
| Frontend scan snapshot + reducer | Users need to see work happening | Trust |
| Agent Orchestration View (React Flow DAG with basic nodes) | Proves system is alive | User confidence |

### Phase 3: Extraction Agents (produces knowledge)

**Build third because you now have artifacts to extract from and a way to show progress.**

| Component | Why Third | Blocks |
|---|---|---|
| AI service boundary (prompt versioning, structured output, model calls) | All extraction uses AI | Agent implementation |
| First extraction agents (PR/MR + Review Comment + Code Analysis) | Produces highest-value memories first | Memory store |
| Candidate memory persistence | Captures raw extraction output | Reconciliation |
| Agent progress events | Shows extraction work in UI | User trust during long scans |

### Phase 4: Memory Reconciliation + Store (makes knowledge trustworthy)

**Build fourth because candidates need validation, confidence, and dedup before user exposure.**

| Component | Why Fourth | Blocks |
|---|---|---|
| Candidate validation service | Ensures schema and source quality | Active memories |
| Confidence computation service | Scores trust factors | Memory activation |
| Deduplication engine | Prevents noisy duplicates | Clean Memory Browser |
| Memory activation logic | Moves validated candidates to active | Dashboard value |
| Memory evidence store | Links memories to source spans | Source-backed display |

### Phase 5: Dashboard + Search (delivers user value)

**Build fifth because you now have trustworthy memories to display.**

| Component | Why Fifth | Blocks |
|---|---|---|
| Memory Browser (filters, cards, detail, curation) | Core product surface | User validation |
| Repository Overview | Landing and scan management | User workflow |
| Decision Timeline | Chronological knowledge view | Context discovery |
| Full-text search (pg_trgm) | Users need to find specific knowledge | Retrieval UX |
| Inline curation actions | Users need to correct extraction errors | Trust maintenance |

### Phase 6: Diagrams (visual architecture layer)

**Build sixth because diagrams depend on structure entities, memories, and source artifacts all being stable.**

| Component | Why Sixth | Enhancement |
|---|---|---|
| Repository structure entity extraction | Diagram needs a structural map | Diagram quality |
| Diagram graph schema and validator | Source of truth before Mermaid | Provenance |
| Deterministic Mermaid compiler | Predictable, testable output | Reliability |
| Diagram generation AI (brief + graph + retry loop) | Produces the views | Architecture tab |
| Mermaid renderer with pan/zoom | Users see and interact with diagrams | Discovery |
| Node/edge click sidebar | Source and memory context on click | Value density |

### Phase 7: Polish and Scale (after core is validated)

| Component | Purpose |
|---|---|
| Incremental scans with cursor tracking | Keep knowledge current |
| Memory health audits | Detect staleness and coverage gaps |
| Semantic search (pgvector) | Natural language retrieval |
| Additional diagram views | Module, Data Flow, Memory Overlay |
| Bulk curation operations | Manage large extraction sets |
| Observability (Sentry, OpenTelemetry) | Production diagnostics |

---

## Key Architectural Decisions

### 1. PostgreSQL as the Only Durable Store

Use PostgreSQL for scans, artifacts, events, memories, diagrams, search, and vectors. Do not add Redis, Elasticsearch, Neo4j, or a separate vector database for MVP.

**Rationale:** Provenance and confidence require joins between memories, source artifacts, scan events, and diagram nodes. A single relational store with extensions (pg_trgm, pgvector) handles all MVP access patterns while keeping operational complexity minimal.

### 2. SSE Over WebSocket for MVP

Use Server-Sent Events for scan progress streaming. User commands (cancel, retry) use REST endpoints.

**Rationale:** The communication pattern is overwhelmingly server-to-client. SSE supports automatic reconnection, event IDs for cursor resumption, and simpler infrastructure (no WebSocket upgrade handling through Cloud Run proxies). Add WebSocket only if bidirectional streaming becomes necessary.

### 3. No Agent Framework (LangChain, CrewAI, etc.)

Build extraction agents as service-owned workers with Pydantic schemas, not through a general-purpose agent framework.

**Rationale:** Parity's trust model requires deterministic validation, source-backed evidence, confidence computation, and audit trails. Frameworks can obscure the boundaries where these gates must operate. The extraction pipeline is a known DAG, not an emergent agent collaboration.

### 4. Grouped DAG, Not Per-Artifact Nodes

The Agent Orchestration View shows one node per agent group (about 12 nodes), not one node per PR, file, or issue.

**Rationale:** Large repositories can have thousands of artifacts. A per-artifact graph becomes unreadable and layout-unstable. Group by agent type with artifact details in the sidebar.

### 5. Mermaid as Compiled Output, Not Source of Truth

Store structured `DiagramGraph` records in PostgreSQL. Compile Mermaid deterministically from validated graphs.

**Rationale:** Source links, memory badges, confidence, validation, migrations, and multiple views all require structured graph data. Raw Mermaid cannot express provenance or be validated against source artifacts.

### 6. Active-by-Default With Gated Confidence

Memories become active immediately after validation, but confidence gates prevent High confidence without source resolution and corroboration.

**Rationale:** Users get immediate value without an approval queue. Trust is maintained through visible confidence bands, source health indicators, and lightweight curation actions.

---

## Confidence Levels

| Architecture Area | Confidence | Rationale |
|---|---|---|
| Component boundaries | HIGH | Derived from three source repo analyses, PRD constraints, and standard pipeline patterns |
| Data flow (scan -> ingest -> extract -> reconcile -> store) | HIGH | Well-established pipeline pattern with clear dependency ordering |
| Event streaming via SSE | HIGH | Confirmed suitable by FastAPI docs, community patterns, and product requirements |
| DAG orchestration model | HIGH | Standard hub-and-spoke with known task graph; validated by multiple source patterns |
| PostgreSQL-first storage | HIGH | Existing scaffold, PRD requirement, and proven pattern for provenance-heavy systems |
| Worker lease model | MEDIUM | Standard pattern, but scaling behavior at high concurrency is untested for this product |
| Diagram generation pipeline | MEDIUM | Based on GitDiagram's validated pattern, but multi-view provenance validation is novel combination |
| Incremental scan cursors | MEDIUM | Standard concept, but provider-specific cursor semantics need implementation validation |
| Confidence computation model | MEDIUM | Rubric is well-reasoned from LORE analysis, but factor weights need tuning through evaluation |
| Vector search integration | MEDIUM | pgvector is proven, but optimal embedding strategy for memory text needs experimentation |

---

## Sources

- Source repo analysis: `.planning/research/source-repos/AGENT_GRAPH.md` (React Flow patterns, orchestration concepts, event model)
- Source repo analysis: `.planning/research/source-repos/GITDIAGRAM.md` (diagram pipeline, validation, Mermaid compilation)
- Source repo analysis: `.planning/research/source-repos/INSTITUTIONAL_MEMORY.md` (memory lifecycle, confidence, source health, curation)
- [Multi-Agent Orchestration Architecture Guide (Augment Code)](https://www.augmentcode.com/guides/multi-agent-orchestration-architecture-guide) - primitives, state management, recovery patterns
- [DAG Orchestration Pattern (DeepWiki/Agentic Workflow Patterns)](https://deepwiki.com/arunpshankar/Agentic-Workflow-Patterns/3.1-dag-orchestration-pattern) - coordinator-specialist model, wave execution
- [AI Agent Design Patterns (Azure Architecture Center)](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns) - orchestration topologies
- [Notes on a Multi-Repo Codebase Intelligence System (Joseph Mosby)](https://josephmosby.com/notes-on-a-multi-repo-codebase-intelligence-system/) - practical ingestion-analysis-storage flow
- [Multi-Agent Orchestration Patterns (AiBrain)](https://www.askaibrain.com/en/posts/11-multi-agent-orchestration-patterns-complete-guide) - pipeline and parallel patterns
- [SSE in 2026 (The Backend Developers)](https://thebackenddevelopers.substack.com/p/server-sent-events-in-2026-streaming) - streaming architecture patterns
- [SemanticForge incremental KG maintenance (arXiv)](https://arxiv.org/html/2511.07584) - incremental update strategies
- Context7: FastAPI StreamingResponse, React Flow controlled graphs, pgvector SQLAlchemy integration

---
*Architecture research for: Parity-Explore*
*Researched: 2026-05-16*
