# Pitfalls Research: Codebase Intelligence Platform

**Domain:** Codebase intelligence, repository memory extraction, multi-agent LLM orchestration
**Project:** Parity-Explore
**Researched:** 2026-05-16
**Overall Confidence:** HIGH (verified against source-repo analysis, official API docs, published research, and production experience reports)

## Critical Pitfalls

These mistakes cause rewrites, trust loss, or fundamental product failure.

### 1. Synthetic/Unverifiable Memory Trust Collapse

**Risk Level:** CRITICAL
**What Goes Wrong:** Extracted memories cite source artifacts (PRs, commits, issues) that do not actually exist or cannot be resolved. Users discover the knowledge base contains fabricated claims, destroying trust in the entire product. LORE's demo repository demonstrates this exactly: memories reference MRs `!42`, `!38`, `!45`, `!50` and users `@alice`, `@bob`, `@charlie` that do not exist in the project history, yet the system reasons about them as authoritative.

**Warning Signs:**
- Memories with High confidence that have no resolvable source links
- Source artifact URLs that return 404 or require auth the system does not have
- Memory evidence referencing entities not found in provider API responses
- Users dismissing multiple memories as "wrong" in early usage

**Prevention:**
- Validate every source reference resolves before activation. Store source health per artifact: `verified`, `missing`, `private_unavailable`, `deleted`, `renamed`, `external`, `synthetic`, `unknown`
- Block High confidence when primary evidence is missing or synthetic
- Tag demo/sample memories as `synthetic` and exclude from repository truth by default
- Implement source health checks that run after extraction and periodically during incremental scans
- Display source health badges visibly on every memory card

**Phase Impact:** Must be addressed in the very first extraction phase. Source artifact persistence and health checking are prerequisites for any memory activation.

### 2. LLM Hallucination in Structured Extraction

**Risk Level:** CRITICAL
**What Goes Wrong:** LLMs confidently generate structured extraction outputs (decisions, patterns, architecture claims) that sound plausible but have no basis in the source material. Structured output format (JSON schemas) reduces but does not eliminate hallucination. The model fills required schema fields with invented content to satisfy the schema contract.

**Warning Signs:**
- Memories that cite specific line numbers, file paths, or function names that do not exist
- Extracted decisions that describe debates or alternatives never actually discussed in the PR/issue
- Architecture claims about services/modules that are not in the repository
- High extraction yield from sparse source material (few comments/commits producing many memories)

**Prevention:**
- Require every memory candidate to include explicit `source_artifact_ids` and `evidence_spans` that reference real persisted artifacts
- Cross-validate extracted claims: if a memory says "decided in PR #42", verify PR #42 exists and contains related discussion
- Use a "smaller high-confidence set is better than many weak guesses" extraction policy
- Implement a decision/noise discrimination rubric: exclude approvals, LGTM, bot comments, routine fixes, pure style nits
- Store prompt version, model, schema version, and raw model output hash for every extraction run
- Build evaluation fixtures with known-good and known-bad extraction scenarios

**Phase Impact:** Extraction agent design must include validation from day one. Do not ship extractors without source-backing verification.

### 3. Unbounded Token Cost Explosion

**Risk Level:** CRITICAL
**What Goes Wrong:** A large repository scan sends excessive content to LLMs without budget controls. A single repo with 5,000 PRs, 20,000 commits, and 100,000 review comments can easily cost hundreds of dollars per scan. Without metering, a few scans can exhaust monthly budgets. Multi-agent systems use approximately 15x more tokens than simple chat interactions.

**Warning Signs:**
- No per-scan cost estimation before execution
- No per-agent-run token tracking
- Scans that run for hours without completion
- Monthly LLM bills that spike unexpectedly
- No correlation between scan scope and actual token consumption

**Prevention:**
- Estimate token cost BEFORE scan execution based on artifact counts, source types, and extraction depth
- Present scan scope estimate to user before confirming (inspired by GitDiagram's cost gate)
- Implement per-scan and per-agent-run token budgets with circuit breakers
- Track and persist `model_usage` (input tokens, output tokens, model, cost) per agent run
- Use tiered model routing: cheap models for classification/filtering, expensive models only for extraction
- Summarize large artifacts before sending to extraction (PR with 500 comments should be condensed)
- Cap input context per extraction call: RAG pipelines often pass 4-8 long documents when a snippet would do
- Set `per_page=100` on all VCS API pagination to minimize requests
- Batch related artifacts intelligently rather than one-at-a-time extraction calls

**Phase Impact:** Token budgeting must be designed into the scan planning phase. Cost estimation endpoint should ship before scan execution.

### 4. Process-Local State Loss

**Risk Level:** HIGH
**What Goes Wrong:** Scan state, agent progress, event history, and extraction results are stored in Python process memory or ephemeral structures. When workers restart, connections drop, or Cloud Run scales down, all in-progress work is lost. Users see scans stuck at partial completion with no way to recover.

**Warning Signs:**
- Python dictionaries or module-level variables storing scan state (bleachAgentBuilder's `_config_storage` pattern)
- FastAPI `BackgroundTasks` used for long-running scan execution
- No scan state visible after browser refresh
- Worker restart causes complete scan restart
- Scan progress that cannot survive SSE disconnection

**Prevention:**
- Persist all scan state in PostgreSQL: scans, agent_runs, scan_events, source_artifacts, counters, cursors
- Use row-level state transitions with `FOR UPDATE SKIP LOCKED` for worker claims
- Commit frequently at artifact or batch boundaries, not just at scan completion
- Store worker lease and heartbeat so dead workers can be detected
- Frontend must rebuild state from snapshot + event replay, never from local memory alone
- Use SSE with `after=<event_id>` reconnection, not session-pinned connections

**Phase Impact:** Data model and worker design in Phase 1. Never build features on process-local state assumptions.

### 5. Multi-Agent Coordination Cascade Failure

**Risk Level:** HIGH
**What Goes Wrong:** Multi-agent LLM systems fail at rates between 41-86.7% in production. The MAST failure taxonomy identifies 14 failure modes across three categories: specification ambiguity (41.8%), inter-agent misalignment (36.9%), and verification gaps (21.3%). Agents duplicate work, skip verification, proceed with wrong assumptions, or ignore other agents' output.

**Warning Signs:**
- Duplicate memory candidates from different extractors for the same source
- Extraction agents that produce outputs contradicting each other
- Downstream agents receiving malformed or empty inputs from upstream agents
- Agents proceeding despite upstream failures (no dependency gating)
- One agent blocking the entire pipeline with slow or errored execution

**Prevention:**
- Use deterministic orchestration, not LLM-driven coordination. The orchestrator should be code, not another LLM
- Define strict agent contracts: typed input bundles, typed output schemas, explicit dependencies
- Implement per-agent-run status machine: `queued -> running -> waiting -> retrying -> completed/errored/skipped/cancelled`
- Gate downstream agents on upstream completion with explicit dependency edges
- Isolate agent failures: one agent erroring on one artifact should not fail the entire scan
- Deduplicate across agents as a first-class reconciliation step, not an afterthought
- Store `agent_run_id` and `source_artifact_id` on every candidate to trace lineage

**Phase Impact:** Agent contract design and orchestration state machine must be designed in Phase 1 before any extraction agents are built.

## LLM-Specific Pitfalls

### 6. Context Window Overflow on Large Repositories

**Risk Level:** HIGH
**What Goes Wrong:** Large repositories (Django: 800,000 lines, Linux kernel: millions) cannot fit in any context window. Even with 200K token contexts, only ~0.8% of Django's codebase fits. Naive approaches that try to stuff all relevant context produce truncated, incoherent extraction.

**Warning Signs:**
- Extraction quality degrades silently as repo size increases
- Token limit errors from the model API
- Extractors receiving truncated or cut-off source material
- Memory quality inversely correlated with repository size

**Prevention:**
- Build provider-neutral artifact bundles that are pre-summarized and scoped per extraction task
- Never pass entire repository content to one LLM call
- Use structure-aware context: symbols, call graphs, dependencies, and history rather than flat file dumps
- Implement artifact batching: process PRs/issues/commits in reasonable batches
- For code analysis, use API tree listing plus selected file content, not full repo clone
- Pre-filter noise: skip vendored dependencies, binary files, lockfiles, generated code, bot comments
- Each extractor receives only its relevant domain artifacts, not everything

**Phase Impact:** Artifact bundle construction design in the ingestion phase. Must be right before extraction agents run.

### 7. Silent Model Upgrades Breaking Extraction

**Risk Level:** MEDIUM
**What Goes Wrong:** LLM providers silently update or deprecate model versions. Extraction outputs that worked with `gpt-4-0613` may produce different structured outputs with a newer snapshot. Schema compliance, extraction quality, and cost can all change without warning.

**Warning Signs:**
- Extraction quality changes without code deployment
- Structured output schema violations that previously passed
- Cost-per-scan changing without scan scope changes
- Different confidence distributions across scans with no code changes

**Prevention:**
- Pin model versions explicitly in configuration (e.g., `gpt-4o-2024-08-06` not `gpt-4o`)
- Store model identifier, prompt version, and schema version on every extraction run
- Build regression test fixtures that can detect extraction quality drift
- Maintain a model migration checklist: test new versions against fixtures before switching
- Use structured output parsing with strict Pydantic schemas that validate model responses
- Design for model portability: extraction service boundary should not leak provider-specific behavior

**Phase Impact:** LLM service boundary design. Version pinning and output validation from the first extraction implementation.

### 8. Prompt Length Ceiling Defining Architecture

**Risk Level:** MEDIUM
**What Goes Wrong:** LORE's repository hit a 64 KiB AI Catalog limit, forcing architectural compromises. Prompts that grow with each new extraction type or source category eventually hit platform limits, leading to either prompt fragmentation that loses context or monolithic prompts that cannot be maintained.

**Warning Signs:**
- Single prompts exceeding 10,000 tokens
- Prompt modifications requiring careful word counting
- Different extraction types crammed into one prompt to "share context"
- Adding a new memory type requires modifying existing extraction prompts

**Prevention:**
- Use modular, versioned extraction prompts per memory type/source category
- Keep prompts narrow: one worker extracts one category, not "analyze everything"
- Store extraction rubrics and schema definitions separately from prompt text
- Use system/user message separation to keep stable instructions separate from variable context
- Build evaluation fixtures per memory type that test prompt changes in isolation
- Never let platform prompt limits define core architecture

**Phase Impact:** Prompt design strategy before building extraction agents.

## VCS API Pitfalls

### 9. Rate Limit Stalls Appearing as Dead Scans

**Risk Level:** HIGH
**What Goes Wrong:** GitHub REST API allows 5,000 requests/hour for authenticated users (15,000 for Enterprise Cloud). A repository scan touching PRs, reviews, issues, commits, files, and pipelines can exhaust this in minutes for active repos. When rate-limited, the scan appears stuck with no user-visible explanation. Secondary rate limits add further constraints: no more than 100 concurrent requests, 900 points/minute, and 90 seconds CPU time per 60 seconds.

**Warning Signs:**
- Scans that pause for minutes with no visible progress
- 429 responses in logs without user-facing explanation
- Users cancelling and re-starting scans (making the problem worse)
- Ingestion completing for some artifact types but stalling on others

**Prevention:**
- Read `X-RateLimit-Remaining` and `X-RateLimit-Reset` headers on every API response
- Surface rate-limit wait state explicitly in scan events: "Waiting for GitHub rate limit reset (47s remaining)"
- Use conditional requests (ETags) to avoid counting against primary rate limit (304 responses are free)
- Use GitHub App installation tokens instead of OAuth PATs (scalable rate limits: base 5,000 + 50/repo beyond 20)
- Serialize write/mutation requests with at least 1-second spacing (secondary limit requirement)
- Implement adaptive backoff: slow down before hitting limits, not after
- For GitLab: respect `RateLimit-Remaining` and `Retry-After` headers similarly
- Design ingestion to be interruptible and resumable at the artifact level

**Phase Impact:** VCS adapter implementation. Rate limit handling must be in the adapter layer from the start.

### 10. Pagination State Corruption on Large Collections

**Risk Level:** MEDIUM
**What Goes Wrong:** GitHub/GitLab paginated endpoints can have items inserted or deleted between page fetches. A PR merged while iterating page 3 of 50 can shift IDs, causing missed or duplicated artifacts. ETags are per-page, not per-collection: a 304 on page 1 does not mean pages 2-5 are unchanged.

**Warning Signs:**
- Duplicate source artifacts in the database from the same scan
- Missing artifacts that exist in the provider but were not ingested
- Inconsistent artifact counts between provider UI and Parity's stored artifacts
- Ingestion errors on "already exists" constraint violations

**Prevention:**
- Store per-page ETags and validate individually
- Use cursor-based pagination where available (GraphQL) over offset-based
- Deduplicate ingested artifacts by `(provider, provider_project_id, artifact_type, provider_artifact_id)` at the database level with UNIQUE constraints
- Accept that large paginated scans may have small inconsistencies; incremental rescans catch gaps
- For incremental scans, use `updated_since` or `merged_after` cursors rather than re-paginating entire collections
- Store `content_hash` on artifacts to detect genuine changes vs. pagination drift

**Phase Impact:** VCS adapter design and source artifact schema. Use idempotent upserts from the first implementation.

### 11. Webhook Unreliability for Incremental Updates

**Risk Level:** MEDIUM
**What Goes Wrong:** Teams planning webhook-driven incremental updates discover that webhooks are unreliable: they can be delayed, duplicated, delivered out of order, or dropped entirely during provider outages. Building incremental scanning solely on webhooks creates a system that silently drifts from truth.

**Warning Signs:**
- Missed updates that exist in provider but not in Parity
- Duplicate processing of the same event
- Out-of-order events causing state corruption
- Webhook endpoint downtime causing permanent data gaps

**Prevention:**
- Defer webhooks entirely for MVP. Use polling-based incremental scans with stored cursors
- When webhooks are added later, use them as hints to trigger rescans, not as the source of truth
- Always reconcile webhook-triggered updates against the provider API
- Implement idempotent processing: same event delivered twice must produce same result
- Store webhook delivery metadata for debugging missed events

**Phase Impact:** Defer to post-MVP. Use manual and scheduled incremental scans first.

## Performance Pitfalls

### 12. Full-Table Vector Scans Before Index Threshold

**Risk Level:** HIGH
**What Goes Wrong:** pgvector without indexes performs exact (brute-force) nearest-neighbor search. This is fine for hundreds of vectors but catastrophic for tens of thousands. Teams add embeddings early, experience fast queries with small data, then see 5-10 second queries once data grows past ~10,000 vectors. Additionally, IVFFlat indexes built on empty/small tables produce poor clusters that permanently hurt recall even after more data arrives.

**Warning Signs:**
- Semantic search latency increasing linearly with memory count
- Database CPU spikes during vector similarity queries
- Index build operations taking hours on large datasets
- Recall quality dropping after adding an IVFFlat index to a small dataset

**Prevention:**
- Start with exact cosine ordering for small data (first few thousand memories)
- Add HNSW index (not IVFFlat) once corpus exceeds ~5,000-10,000 vectors. HNSW provides stable recall at any data size
- Never build IVFFlat indexes before representative data is loaded
- Monitor embedding storage: 1536-dimension OpenAI embeddings consume ~57 GB for 10M vectors
- Keep embeddings in a separate table from core memory records so index operations do not lock primary queries
- Tune `ef_search` (HNSW) or `probes` (IVFFlat) based on actual recall requirements
- For filtered vector search (e.g., "semantic search within this repo"): pgvector cannot push filters into index scan. Use pre-filtering with partial indexes or separate queries

**Phase Impact:** Embedding storage design. Plan for index migration strategy before writing embedding data.

### 13. Scan Duration Exceeding Infrastructure Timeouts

**Risk Level:** HIGH
**What Goes Wrong:** Cloud Run default request timeout is 300 seconds. Load balancers enforce idle timeouts (often 4 minutes). SSE connections through Global HTTPS Load Balancers with serverless NEGs on Cloud Run experience throttling and premature disconnection. A comprehensive repository scan taking 10-30 minutes will outlive these timeouts multiple times.

**Warning Signs:**
- SSE connections dropping mid-scan with no error
- 504 Gateway Timeout errors on long scans
- Scans appearing complete in the backend but the frontend never receiving final events
- Users refreshing and losing track of scan state

**Prevention:**
- Never run scans inside HTTP request handlers. Use a separate worker service/process
- SSE endpoint should be a lightweight tail on the persisted event log, not the scan executor
- Emit heartbeat events every 15-30 seconds to prevent idle timeout disconnection
- Set Cloud Run request timeout to maximum for the SSE endpoint (up to 60 minutes)
- Provide snapshot + replay: client reconnects with `after=<last_event_id>` and catches up
- Add a polling fallback for environments where SSE is unreliable (corporate proxies, mobile)
- Test SSE through the actual production load balancer, not just direct Cloud Run URL
- Consider using `X-Accel-Buffering: no` and equivalent headers to prevent proxy buffering

**Phase Impact:** Worker architecture and SSE endpoint design in Phase 1. Must be validated against actual Cloud Run deployment.

### 14. Deduplication Becoming Quadratic at Scale

**Risk Level:** MEDIUM
**What Goes Wrong:** Naive entity resolution requires comparing every memory candidate to every other candidate: n^2/2 comparisons. With 1,000 candidates per scan this is manageable (500K comparisons), but with 10,000 candidates from a large repo or cross-repo aggregation, it becomes 50 million comparisons per scan.

**Warning Signs:**
- Deduplication step taking longer than extraction
- Memory count growing linearly with scan count despite extracting the same decisions repeatedly
- Database queries for "find similar memories" timing out
- Obvious duplicates appearing in the Memory Browser

**Prevention:**
- Use blocking strategies (10x more important than matching): group candidates by repository + memory_type + canonical_scope_path before comparing
- Combine deterministic keys (exact source artifact match, normalized summary hash) with semantic similarity
- Use embedding-based blocking for semantic near-duplicates: find candidates within cosine distance threshold before expensive comparison
- Merge evidence without overwriting curated text: combine source artifacts from duplicates
- Create `conflicts_with` relations rather than silently merging contradictory memories
- Run deduplication incrementally: new candidates check against existing active memories, not all-vs-all

**Phase Impact:** Reconciliation service design. Must be addressed before the second scan of any repository.

## Architectural Anti-Patterns

### 15. Mermaid-as-Source-of-Truth

**Risk Level:** HIGH
**What Goes Wrong:** Generating raw Mermaid text from the LLM and storing it as the primary diagram artifact. This makes diagrams impossible to validate for provenance, impossible to badge with confidence/memory counts, impossible to migrate when Mermaid syntax changes, and impossible to query relationally. GitDiagram's strongest lesson is that Mermaid should be a compiled output, not the source of truth.

**Warning Signs:**
- Diagram nodes that cannot link to source artifacts or memories
- No validation possible between diagram content and actual repository structure
- Diagram regeneration required for any metadata change (confidence update, new memory)
- Mermaid syntax errors from LLM output that cannot be automatically corrected
- No way to add badges, interaction handlers, or alternate views without regenerating

**Prevention:**
- Persist a typed `DiagramGraph` (nodes, edges, groups, source refs, confidence, relations) as the canonical diagram artifact
- Compile Mermaid deterministically from the validated graph
- Store Mermaid as a derived artifact with compiler version and graph hash
- Validate graph against scan snapshot: nodes must reference real structure entities, edges must have evidence
- Use validation feedback loops: feed graph errors back to the Diagram Agent for retry
- Keep compilers per view type, testable without LLM

**Phase Impact:** Diagram data model design. Must be right from the first diagram implementation.

### 16. One Monolithic Extraction Prompt

**Risk Level:** HIGH
**What Goes Wrong:** A single "analyze this repository" prompt that tries to extract all memory types simultaneously. Results in poor extraction quality, inability to iterate on one type without affecting others, untestable outputs, and eventual prompt length ceiling. LORE hit this when their condensed flow exceeded 64 KiB.

**Warning Signs:**
- Extraction prompt exceeding 5,000 tokens of instructions
- Adding a new memory type requires modifying existing working prompts
- Cannot write targeted evaluation tests for specific memory types
- Extraction quality varies wildly between memory types from the same call
- Token costs scaling with instruction complexity rather than source material size

**Prevention:**
- One extraction worker per source category x memory type domain
- Each worker has its own prompt, schema, evaluation fixtures, and version
- Workers receive scoped artifact bundles, not the entire repository
- Reconciliation happens as a separate deterministic step after all extractors run
- Keep extraction rubrics (what counts as a decision vs. noise) as testable schema rules

**Phase Impact:** Extraction pipeline architecture. Define agent boundaries before implementing any extractor.

### 17. Frontend-Driven Scan Truth

**Risk Level:** HIGH
**What Goes Wrong:** Building the orchestration UI first and deriving scan state from frontend visual state rather than persisted backend events. When users refresh, switch tabs, reconnect after network issues, or open the scan on another device, state is lost or inconsistent. Simulated progress (bleachAgentBuilder pattern) destroys trust in a transparency-focused product.

**Warning Signs:**
- Graph state that resets on browser refresh
- Different users seeing different scan states
- Progress that continues even when the backend worker has crashed
- Scan "completed" in UI but memories never appearing in the browser
- No way to audit what happened during a scan after the fact

**Prevention:**
- All scan state is authoritative only from the database: scan status, agent_run statuses, counters, events
- Frontend is a pure projection of persisted state: snapshot + event deltas
- Never simulate progress. Every status change comes from a persisted event
- Store worker heartbeat and lease so the UI can distinguish "slow" from "dead"
- Provide snapshot endpoint for reconnect that includes full current state
- Event log enables post-hoc debugging and audit

**Phase Impact:** Backend event model must exist before the frontend orchestration view is built.

### 18. Agent-Owned Provider Access

**Risk Level:** MEDIUM
**What Goes Wrong:** Giving extraction agents direct access to VCS provider APIs (GitHub/GitLab tools). This causes authorization sprawl, inconsistent retry behavior, rate-limit exhaustion from uncoordinated concurrent requests, and inability to audit what was actually fetched.

**Warning Signs:**
- Rate limits exhausted faster than expected
- Agents fetching artifacts outside the authorized source scope
- No central record of what was fetched from the provider
- Inconsistent pagination behavior across different agents
- Cannot reproduce extraction results because agent dynamically chose what to fetch

**Prevention:**
- Backend ingestion builds provider-neutral artifact bundles before extraction
- Agents receive pre-assembled bundles, never raw provider credentials or API access
- All provider communication goes through the VCS adapter layer with centralized rate-limit tracking
- Source artifacts are persisted before extraction, creating an auditable record of what was available
- Extraction agents are deterministic given the same input bundle

**Phase Impact:** VCS adapter and ingestion service design. Must be established before extraction agents.

### 19. Active-by-Default Without Validation Gates

**Risk Level:** MEDIUM
**What Goes Wrong:** Making memories active and visible immediately upon extraction without schema validation, source health checks, or confidence computation. Low-quality or hallucinated memories pollute the knowledge base and damage user trust before they can be corrected.

**Warning Signs:**
- Users spending more time dismissing bad memories than using good ones
- Memories with no resolvable source links appearing as active
- Low-confidence inferred memories displayed identically to high-confidence confirmed ones
- First-time users seeing a noisy, unreliable dashboard

**Prevention:**
- Active-by-default is acceptable, but only after: schema validation, source reference resolution, confidence computation, and deduplication check
- Show active memories immediately, but with visible confidence bands and source health badges
- Low-confidence and source-missing memories should be visually distinct (not hidden, but clearly uncertain)
- Provide immediate inline curation: dismiss, flag, edit, confirm
- Never let activation bypass source health checking
- Keep "active" as the default status, but make "needs review" visually prominent for low-confidence items

**Phase Impact:** Memory validation pipeline. Must be complete before the Memory Browser is shown to users.

### 20. Markdown/Wiki as Canonical Store

**Risk Level:** MEDIUM
**What Goes Wrong:** Storing memories as markdown files, wiki pages, or issue comments (the LORE pattern). Creates fragile parsing, weak concurrency, limited query capability, no relational integrity, and no transactional guarantees. Makes deduplication, search, confidence scoring, and curation auditing nearly impossible to implement correctly.

**Warning Signs:**
- Regex-based memory parsing in production code
- Memories that lose formatting or fields during round-trip
- No way to query "all memories with Low confidence for module X"
- Concurrency bugs when multiple scans update the same wiki page
- Schema migrations requiring manual text reformatting

**Prevention:**
- Use PostgreSQL structured tables with JSONB for evolving payloads
- Markdown can be an export format, never the canonical store
- Design schema for queryability: repo, type, status, confidence, source health, scope path, date range, curation state
- Use immutable curation event log rather than mutating memory text to record edits
- Relational integrity for evidence links, scope paths, and memory relations

**Phase Impact:** Data model design in Phase 1. Non-negotiable.

## Incremental Scan Pitfalls

### 21. Incremental Scan State Explosion

**Risk Level:** HIGH
**What Goes Wrong:** Incremental scanning requires tracking what has already been processed across multiple dimensions: per-source-type cursors, content hashes, artifact states, and partial extraction state. Teams underestimate the complexity and either lose state (re-extracting everything) or miss changes (stale knowledge base).

**Warning Signs:**
- Incremental scans taking almost as long as full scans
- Memories extracted from unchanged source artifacts
- Changed PRs/issues not triggering re-extraction
- Cursor state that cannot be debugged or manually corrected
- "Last scan" timestamp being the only incremental mechanism (misses reopened PRs, edited comments)

**Prevention:**
- Store per-source-type cursors independently: last PR/MR updated_at, last commit SHA, last issue update, last wiki revision, code tree hash
- Use `content_hash` on source artifacts to detect genuine changes vs. metadata-only updates
- Design incremental as "detect new/changed artifacts, re-extract only those, reconcile with existing memories"
- Accept that some incremental scenarios require partial re-extraction (edited PR description may change a decision)
- Provide manual "full rescan" as an escape hatch when incremental state becomes suspicious
- Make cursor state inspectable and resettable by administrators

**Phase Impact:** Incremental scan design. Should be architected alongside the first full scan, not bolted on later.

### 22. Memory Staleness from Superseded Decisions

**Risk Level:** MEDIUM
**What Goes Wrong:** A memory extracted from PR #42 says "use Redis for caching" but PR #78 (merged later) removes Redis and switches to Memcached. Without detecting supersession, the active memory provides outdated guidance. This is more subtle than source-missing: the source still exists, but the decision has been reversed.

**Warning Signs:**
- Active memories contradicting current code state
- Users reporting "the system told me to do X but the code does Y"
- No mechanism for newer extractions to update or supersede older ones
- Decision timeline showing conflicting active memories for the same topic

**Prevention:**
- Track `memory_relations` including `supersedes`, `conflicts_with`, and `corroborates`
- During incremental extraction, check new candidates against existing active memories for same scope/topic
- Use code structure analysis: if a memory governs a file/module that has been significantly refactored, flag for review
- Implement health audits that compare memory claims against current repository state
- Show supersession chains in the Decision Timeline rather than hiding old decisions

**Phase Impact:** Memory relation model and reconciliation service. Design in Phase 1, implement health auditing after basic extraction works.

## Real-Time UI Pitfalls

### 23. Event Storm Overwhelming the Frontend

**Risk Level:** MEDIUM
**What Goes Wrong:** A scan processing 5,000 artifacts emits events for every artifact discovered, started, completed, plus memory candidates. The frontend receives hundreds of events per second, causing React re-renders that freeze the UI, memory leaks from unbounded event accumulation, and graph layout thrashing.

**Warning Signs:**
- Browser tab becoming unresponsive during active scans
- Memory usage growing continuously during scan observation
- React Flow graph flickering or jumping during event processing
- Event log growing to tens of thousands of entries in a single scan

**Prevention:**
- Batch and coalesce events: emit periodic counter snapshots rather than per-artifact events for high-volume phases
- Implement event windowing: frontend keeps last N events per agent, with full history available via pagination
- Use `requestAnimationFrame` or debounced state updates for graph node data changes
- Never rebuild all React Flow nodes on every event; update only changed node data immutably
- Preserve graph viewport, selection, and layout across event updates
- Cap client-side event buffer and provide "load more" for historical events
- Use virtualized lists for event logs (TanStack Virtual)

**Phase Impact:** Frontend event reducer and graph update strategy. Design for performance from the first SSE consumer implementation.

### 24. Reconnection Gaps Creating Phantom State

**Risk Level:** MEDIUM
**What Goes Wrong:** SSE disconnection during a scan causes the frontend to miss events. Without proper reconnection, the UI shows a stale graph (agents stuck in "running" that have completed, missing memories, wrong counters). Users cannot distinguish "actually stuck" from "missed update."

**Warning Signs:**
- Graph showing "running" for agents that completed minutes ago
- Memory count in the header not matching the Memory Browser
- Users reporting "scan never finished" when backend logs show completion
- Counter values that decrease when they should only increase

**Prevention:**
- Implement `after=<event_id>` parameter on SSE endpoint that replays missed events
- Provide a snapshot endpoint that returns complete current state (scan + all agent_runs + counters + latest cursor)
- On reconnect: fetch snapshot first, then resume stream from snapshot's event cursor
- Include event sequence numbers for gap detection
- Emit heartbeat events so the client can detect connection death (no event for 30s = reconnect)
- Store authoritative state server-side; frontend is always reconstructable from backend

**Phase Impact:** SSE endpoint and frontend reconnection logic. Must be designed into the event streaming from the start.

## Phase-Specific Warnings

| Phase Topic | Likely Pitfall | Mitigation |
|-------------|---------------|------------|
| VCS OAuth/Authorization | Token storage in localStorage, missing revocation, scope creep | Server-side encrypted token storage, explicit per-repo grants, revocation state tracking |
| Source Artifact Ingestion | Rate limit stalls, pagination drift, incomplete ingestion | Adaptive rate-limit handling, content hash dedup, resumable cursors, heartbeat events |
| Extraction Pipeline | Hallucinated memories, unbounded costs, prompt ceiling | Source-backing validation, token budgets, modular prompts, evaluation fixtures |
| Memory Activation | Active-by-default with no quality gates | Validation pipeline before activation, visible confidence/health badges |
| Deduplication | Quadratic scaling, silent merges losing context | Blocking strategies, embedding-based near-dedup, conflict relations over silent merge |
| Diagram Generation | Mermaid-as-truth, hallucinated architecture, render failures | Typed graph as truth, provenance validation, deterministic Mermaid compilation, render error persistence |
| Event Streaming (SSE) | Infrastructure timeouts, proxy buffering, reconnection gaps | Heartbeats, snapshot+replay, polling fallback, Cloud Run timeout configuration |
| Orchestration UI | Frontend-driven truth, event storm, graph layout churn | Backend-authoritative state, event coalescing, immutable node updates, stable layout |
| Incremental Scanning | State explosion, missed changes, stale memories | Per-source cursors, content hashing, supersession detection, manual rescan escape hatch |
| Vector Search | Index performance cliff, filtered search degradation | HNSW over IVFFlat, separate embedding table, pre-filtering strategies |
| Multi-Agent Coordination | Cascade failures, specification ambiguity, work duplication | Deterministic orchestration, typed contracts, isolated failures, reconciliation step |
| Token Cost Management | Budget explosion, no attribution, no estimation | Per-scan estimation, per-agent tracking, tiered model routing, context summarization |

## Sources

- LORE repository analysis (synthetic memory trust failure, memory lifecycle, source health) - `.planning/research/source-repos/INSTITUTIONAL_MEMORY.md`
- GitDiagram repository analysis (Mermaid compilation, validation loops, graph-as-truth) - `.planning/research/source-repos/GITDIAGRAM.md`
- bleachAgentBuilder repository analysis (process-local state, simulated progress, graph patterns) - `.planning/research/source-repos/AGENT_GRAPH.md`
- [GitHub REST API Rate Limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api) - 5,000 req/hr authenticated, secondary limits, conditional requests
- [GitHub API Best Practices](https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api) - pagination, ETags, webhook vs polling
- [Why Multi-Agent LLM Systems Fail (MAST taxonomy)](https://arxiv.org/html/2503.13657v1) - 14 failure modes, 41-86.7% failure rates
- [Multi-Agent in Production 2026](https://medium.com/@Micheal-Lanham/multi-agent-in-production-in-2026-what-actually-survived-f86de8bb1cd1) - coordination patterns that survived production
- [pgvector Performance Benchmarks](https://www.instaclustr.com/education/vector-database/pgvector-performance-benchmark-results-and-5-ways-to-boost-performance/) - HNSW vs IVFFlat, scaling characteristics
- [The Case Against pgvector](https://alex-jacobs.com/posts/the-case-against-pgvector/) - filtered search limitations, scaling boundaries
- [SSE Not Production Ready After a Decade](https://dev.to/miketalbot/server-sent-events-are-still-not-production-ready-after-a-decade-a-lesson-for-me-a-warning-for-you-2gie) - proxy issues, timeout challenges
- [Cloud Run SSE Streaming Issues](https://discuss.google.dev/t/cloud-run-serverless-neg-behind-global-https-lb-sse-streaming-connections-throttled-vs-direct-cloud-run-url/361659) - load balancer throttling
- [LLM Token Optimization](https://redis.io/blog/llm-token-optimization-speed-up-apps/) - caching, routing, context management
- [LLMOps Cost Management](https://oneuptime.com/blog/post/2026-01-30-llmops-cost-management/view) - metering, attribution, budgeting
- [Entity Resolution at Scale for Knowledge Graphs](https://medium.com/@shereshevsky/entity-resolution-at-scale-deduplication-strategies-for-knowledge-graph-construction-7499a60a97c3) - blocking strategies, n^2 problem
- [Reducing LLM Hallucinations](https://www.getzep.com/ai-agents/reducing-llm-hallucinations/) - knowledge triplets, structured validation, temporal knowledge graphs
- [CGRAG for Large Code Repositories](https://medium.com/@djangoist/how-to-create-accurate-llm-responses-on-large-code-repositories-presenting-cgrag-a-new-feature-of-e77c0ffe432d) - context window challenges, 0.8% of Django fits

---
*Pitfalls research for: Parity-Explore*
*Researched: 2026-05-16*
