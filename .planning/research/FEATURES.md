# Feature Research: Parity-Explore

**Domain:** Codebase intelligence, repository memory extraction, and source-backed engineering knowledge discovery
**Researched:** 2026-05-16
**Confidence:** HIGH for product scope and source-repo-derived feature implications; MEDIUM for sequencing estimates until implementation spikes validate provider limits, scan latency, and extraction precision

## Executive Feature Thesis

Parity-Explore should not compete as another code search, static analysis, or documentation tool. Its feature set should center on one product promise: an authorized repository can become a living, searchable, source-backed knowledge base that explains why the codebase works the way it does. That means the MVP is not merely "scan a repo and summarize it." It needs explicit authorization, durable source artifacts, typed memories, confidence, provenance, deduplication, curation, search, diagrams, and scan transparency working together.

The three inspiration repositories point to the same implementation lesson from different angles. GitDiagram shows that diagram generation should be staged through a structured graph, validation, deterministic Mermaid compilation, and render feedback instead of asking an LLM to produce final Mermaid directly. LORE shows that institutional memory needs lifecycle, evidence, source health, confidence, deduplication, health checks, and curation, while its synthetic memory issue is a concrete warning against unsourced active knowledge. bleachAgentBuilder shows that a graph UI is useful when it reflects a real orchestration model, although Parity must make scan state durable rather than simulated or process-local.

Feature priority should follow trust dependencies. Source authorization and artifact persistence come before extraction. Extraction evidence and confidence come before active-by-default visibility. Reconciliation and curation come before bulk scale. Search and dashboard UX should expose source health and uncertainty, not hide them. Diagram and live graph features should be built on persisted scan/memory/diagram models, not on frontend-only visual state.

## Table Stakes

Features users will assume exist. Missing these makes Parity-Explore feel incomplete or unsafe.

| Feature | Why Expected | Complexity | Implementation Notes |
|---------|--------------|------------|----------------------|
| Explicit VCS account connection | Users need to connect GitHub or GitLab before Parity can inspect private repositories. | HIGH | Use OAuth or app installation flows; do not accept browser-local PAT storage as a product pattern. Persist provider identity, scopes, token metadata, and revocation status server-side. |
| Repository authorization before scan | Privacy and trust require users to authorize each repository intentionally. | HIGH | Scan creation should fail unless repository ID, provider, selected source types, branch/default ref, and scan depth are explicitly granted. |
| Source-type selection | Teams may allow code scans while withholding issues, pipelines, or docs. | MEDIUM | Include source toggles for code, PRs/MRs, reviews, issues, commits, docs/wiki, release notes, and pipeline metadata. Store the selected source set on every scan. |
| Scan scope estimate | Users need to know whether a first scan will take seconds or minutes. | MEDIUM | Estimate artifacts, source categories, default 3-month depth, provider rate-limit risk, and extraction stages. GitDiagram's cost gate becomes Parity's scan-planning gate. |
| Provider-neutral VCS adapter | MVP targets GitHub and GitLab, while the extraction pipeline should not care which provider supplied an artifact. | HIGH | Adapter methods should cover repository list, code tree, file content, PR/MR metadata, review comments, issues, commits, pipeline metadata, docs/wiki pages, release notes, and source URL construction. |
| Durable raw source artifact store | Every memory and diagram claim needs a resolvable source record. | HIGH | Persist provider, repo, artifact type, external ID/IID/SHA/path, title, URL, timestamps, content hash, scan ID, raw metadata, and fetch health before extraction. |
| Initial bounded repository scan | Users need a useful first run without having to configure a deep historical import. | HIGH | Default to last 3 months, with configurable source depth. For weak PR/review cultures, still scan commits, docs, and code comments where authorized. |
| Incremental scan cursors | Repository knowledge must stay current after the first scan. | HIGH | Track per-provider/source cursors: last PR/MR, commit SHA, issue update time, pipeline page, wiki/doc revision, and code tree hash. |
| Typed repository memory records | Generic summaries are not enough; users need structured decisions, patterns, risks, and lessons. | HIGH | Support memory types from the PRD: Decision, Rejected Approach, Pattern, Anti-Pattern, Bug Lesson, Review Rule, Architecture Constraint, Pipeline Lesson, Ownership Note, Convention, Risk. |
| Source-backed memory evidence | Every memory must show why it exists. | HIGH | Store many-to-many `memory_sources` with artifact IDs, evidence spans or line/comment/diff ranges where available, source health, and provider URL. |
| Confidence bands with reasons | Users need to know which memories are firm and which are inferred. | HIGH | UI shows Low/Medium/High; backend stores component reasons such as explicit decision language, corroboration, repeated review evidence, source resolution, stale penalty, weak-scope penalty, and human confirmation. |
| Source health indicators | Active memories can only be trusted when their references still resolve. | HIGH | Show verified, missing, private unavailable, deleted, renamed, external, synthetic, unknown, inferred-from-code, corroborated, and human-confirmed states. Prevent High confidence when primary evidence is missing or synthetic. |
| Active-by-default memories | The knowledge base should become useful without forcing an approval queue. | MEDIUM | Newly validated memories become active immediately, while low-confidence and inferred items are visually distinct and easy to correct. |
| Inline memory curation | Users need lightweight cleanup when extraction is wrong. | HIGH | Memory cards should expose dismiss, edit, flag, merge, confirm, supersede, and needs-discussion actions without forcing a separate review queue. |
| Curation audit trail | Corrections must be explainable later. | HIGH | Persist immutable events: created, activated, edited, flagged, removed, superseded, merged, source unverified, source reverified. Do not encode history by mutating rationale text. |
| Deduplication and reconciliation | Large scans will produce overlapping candidate memories. | HIGH | Combine deterministic keys with semantic similarity. Merge evidence without overwriting curated text; create conflict relations when memories disagree. |
| Memory Browser | The primary product surface must let users inspect and manage extracted knowledge. | HIGH | Filter by repo, type, status, confidence, source type, source health, scope/module/path, owner, date range, and scan. Cards need evidence drawers and inline actions. |
| Full-text search | Users will search exact concepts, modules, and rationale text. | MEDIUM | Use PostgreSQL `pg_trgm` indexes over title, summary, rationale, paths, source titles, and participants. |
| Semantic search groundwork | Natural language "what do we know about X?" is central to knowledge discovery. | MEDIUM | Store pgvector embeddings for memory text and source snippets, but rerank by confidence, source specificity, scope overlap, and source health. |
| Repository Overview tab | Users need a landing surface for connected repos and scan status. | MEDIUM | Show connected repositories, last scan, selected sources, memory counts by type/status/confidence, source health summary, and scan actions. |
| Architecture Diagram tab | PRD requires auto-generated interactive Mermaid architecture diagrams. | HIGH | Render generated views, not editable diagrams. Nodes and edges should link to source artifacts and related memories through an in-app sidebar. |
| Memory Browser tab | Users need the core search, filter, and curation workspace. | HIGH | Keep density high and work-focused. Use table/list/card hybrid patterns rather than marketing cards. |
| Decision Timeline tab | Users need to understand how a codebase evolved chronologically. | MEDIUM | Default entries show title and 1-2 line summary with expandable source-backed detail, rationale, confidence, status, and supersession state. |
| Live Agent Orchestration View | Long scans need transparent progress so users do not assume the system is stuck. | HIGH | Display a grouped agent-type DAG with statuses, counters, heartbeats, selected-agent sidebar, and event logs. Use durable scan events with SSE plus REST commands for MVP. |
| Scan event replay and reconnect | Browser sessions can drop during long scans. | HIGH | Provide scan snapshot and SSE `after=<event_id>` stream. Persist authoritative scan/agent state server-side. |
| Bulk cleanup | Initial scans may produce hundreds of memories. | MEDIUM | Bulk select by type, scope, confidence range, source health, source type, scan, and status, then flag/remove/re-scope/merge candidates. |
| Export Mermaid | Users will want diagrams in READMEs, wikis, Notion, or Miro. | LOW | Provide copy/download Mermaid. Be explicit that external edits do not sync back in MVP. |
| PostgreSQL-backed storage/search UX | The product needs durable, queryable state rather than object-only artifacts. | HIGH | Persist users, repositories, scans, source artifacts, agent runs, scan events, memory candidates, memories, memory sources, curation events, diagrams, graph nodes/edges, search indexes, and embeddings. |

## Differentiators

Features that make Parity-Explore meaningfully different from code search, wiki tools, and simple repo visualizers.

| Feature | Value Proposition | Complexity | Implementation Notes |
|---------|-------------------|------------|----------------------|
| Source-backed institutional memory extraction | Converts scattered repository history into reusable decisions, rules, risks, and lessons. | HIGH | LORE validates the concept, but Parity must avoid wiki/comment storage by persisting structured records and evidence spans. |
| Multi-agent extraction pipeline with inspectable work | Users can see which specialist found which knowledge and from what sources. | HIGH | Backend jobs should include Code Analysis, PR/MR Analysis, Review Comment Analysis, Issue Analysis, Commit Analysis, Pipeline Metadata, Docs/Wiki, Memory Structuring, Deduplication/Confidence, Diagram Agent, and Indexing. |
| Grouped live agent DAG | Builds trust during long scans without rendering thousands of artifact nodes. | HIGH | Adapt bleachAgentBuilder's graph/sidebar pattern, but nodes represent agent groups with server-owned statuses and counters. Artifact lists live in the sidebar. |
| Candidate memory streaming | Users can see useful findings appear during scan before final indexing completes. | MEDIUM | Label streamed items as candidates until validation/dedupe completes. Avoid letting candidate previews become canonical UI truth. |
| Computed confidence with explainability | Trust is a product feature, not just a score. | HIGH | Store confidence factors and penalties. Users should be able to open "Why this confidence?" from any memory. |
| Strict source-health gating | Prevents synthetic or broken source references from becoming authoritative knowledge. | HIGH | Inspired by LORE's public trust failure. Missing or synthetic primary sources block High confidence and trigger review/health warnings. |
| Decision versus noise discrimination | Reduces extraction clutter by filtering approvals, bot comments, routine fixes, and style nitpicks. | HIGH | Build extraction rubrics and eval fixtures for explicit decisions, explicit rejections, repeated review rules, code-inferred patterns, and weak inferences. |
| Rejected approach memory | Helps teams avoid retrying known-bad options. | MEDIUM | Extract from PR/MR debate, issues, docs, review threads, and commit reversions. Show alternatives considered and why rejected. |
| Review rule mining | Turns repeated reviewer feedback into searchable conventions. | HIGH | Detect repeated feedback across reviews. Require recurrence or senior-reviewer signal before Medium/High confidence. |
| Bug lesson extraction | Preserves root causes and fixes from issues, commits, and PRs. | HIGH | Needs issue/PR/commit linking, source spans, and "trigger conditions" for surfacing when related modules are touched. |
| Implementation promise tracking | Finds mismatches between issue promises and merged implementation details. | HIGH | LORE's promise verification is a strong differentiator. In MVP, surface promise gaps as dashboard memories rather than blocking merges. |
| Memory relation graph | Captures depends_on, blocks, supersedes, duplicates, conflicts_with, corroborates, and same_topic_as relationships. | HIGH | Enables timeline coherence, dedupe, health checks, and future planning workflows. |
| Decision dependency graph | Lets users explore how decisions depend on, supersede, or conflict with each other. | MEDIUM | Inspired by LORE's Mermaid dependency graph, but should be interactive and source-linked inside Parity. |
| Source-backed architecture diagrams | Explains structure and attaches decisions/risks to components. | HIGH | GitDiagram shows the staged graph approach. Parity should add memory overlays, confidence, and provider-neutral links. |
| Multiple diagram views | Avoids one unreadable infinite diagram for complex repositories. | HIGH | Generate System Context first, with schema ready for Module Flow, Data Flow, Deployment, and Memory Overlay views. |
| Diagram graph as source of truth | Enables validation, source links, badges, recompilation, and migrations. | HIGH | Store structured graph nodes/edges and compile Mermaid deterministically. Mermaid is renderer/export output, not canonical state. |
| Diagram validation feedback loop | Prevents hallucinated nodes, broken links, and invalid Mermaid. | HIGH | Validate schema, IDs, groups, endpoints, source refs, confidence, view budgets, Mermaid syntax, and browser render errors. |
| Node and edge memory badges | Makes architecture diagrams a discovery entry point into repository memory. | MEDIUM | Clicking a node or edge opens an in-app sidebar with source refs, attached memories, confidence, and "open in VCS" actions. |
| Health audit for memories | Keeps a knowledge base current rather than fossilized. | HIGH | Detect stale, source-missing, orphaned-owner, superseded-by-code, low-confidence, disputed, and coverage-gap memories. |
| Coverage gaps | Makes absence of memory legible instead of misleading. | MEDIUM | Show modules/hot files with weak evidence, no memories, stale memories, or low source density. |
| "Why surfaced?" retrieval explanation | Helps users trust search and proactive surfacing. | MEDIUM | Explain scope match, semantic match, confidence, source health, recency, source type, and related artifacts. |
| Pre-planning context workflow | Positions Explore as a work-start companion before code changes begin. | MEDIUM | Dashboard should support searching by module, viewing diagram context, and collecting relevant memories before implementation. |
| Onboarding briefing from memories | Helps new developers understand security, architecture, performance, conventions, incidents, and owners. | MEDIUM | Defer polished report generation until memory quality is proven, but design data model to support it. |
| Prompt/schema version provenance | Makes AI extraction auditable and debuggable. | MEDIUM | Store extractor name, prompt version, schema version, model/provider, run ID, and raw model output where feasible. Show only in diagnostics by default. |

## Anti-Features

Features that seem attractive but would damage MVP focus, trust, or architecture.

| Anti-Feature | Why Requested | Why Problematic | Better Approach |
|--------------|---------------|-----------------|-----------------|
| Silent repository scanning | Makes setup feel effortless. | Violates the PRD's human control model and damages trust. | Require explicit account, repository, source type, and scan initiation choices. |
| Browser-local PAT handling | Easy to implement and demo. | Unsafe for a trust-focused product and provider abstraction. | Use OAuth or app installation with server-side token storage and revocation. |
| Markdown/wiki as canonical memory store | Human-readable and quick to bootstrap. | Creates fragile parsing, weak concurrency, and source integrity gaps. | Use PostgreSQL tables with JSONB payloads and Markdown/export views only. |
| LLM-written Mermaid as final artifact | Fast path to diagrams. | Hard to validate, source-link, migrate, badge, and test. | Have AI propose typed graph data, then validate and compile Mermaid deterministically. |
| Single massive architecture diagram | Looks comprehensive in demos. | Becomes unreadable and contradicts PRD guidance. | Generate multiple scoped views with a selector and stable schema. |
| Two-way diagram editing | Users may want to tweak generated diagrams. | Pulls MVP into diagramming-tool complexity and creates source-of-truth conflicts. | Keep diagrams immutable and auto-generated; allow Mermaid export. |
| Direct Mermaid click navigation only | Simple to implement from GitDiagram. | Bypasses Parity's memory/context value and makes source links the whole interaction. | Click opens Parity detail sidebar; VCS navigation is a secondary action. |
| Raw graph JSON as default scan UX | Useful for debugging. | Too technical for target users and distracts from trust signals. | Put raw graph, model output, and validation attempts behind diagnostics. |
| Simulated scan progress | Makes frontend demos easy. | Users are specifically watching scans to know whether real work is happening. | Drive all statuses from persisted scan events and counters. |
| Client-owned graph state as truth | Fast visual prototype. | Reconnects, refreshes, and worker restarts would lose scan state. | Persist scans, agent runs, events, counters, and cursors server-side. |
| Agent-owned provider search | Lets prompts decide what to inspect. | Causes authorization sprawl, inconsistent retries, and rate-limit risk. | Backend ingestion builds provider-neutral artifact bundles for extractors. |
| One giant prompt workflow | Easy to reason about initially. | Becomes untestable, brittle, and platform-limit-bound. | Use modular extractor prompts, versioned schemas, deterministic validation, and eval fixtures. |
| Active-by-default without source health | Produces immediate visible value. | Can spread false confidence from missing, synthetic, or stale evidence. | Active by default only after schema/source validation; show uncertainty and allow immediate correction. |
| Numeric confidence-first UX | Feels precise. | Users may overinterpret a generated number. | Display Low/Medium/High with source-health and "why" explanation; keep component score internally. |
| Enterprise RBAC/SSO in MVP | Attractive to large buyers. | Blocks core validation and requires organization model maturity. | Defer to Phase 1.5 or later; MVP can focus on explicit single-user authorization. |
| Cross-repo organization memory in MVP | Strategically important. | Requires stronger trust, dedupe, ownership, governance, and access-control primitives. | Defer to Phase 1.5 after single-repo memory quality is proven. |
| MCP server in MVP | Useful for AI tools and IDEs. | Premature before memory schema, provenance, and curation quality are stable. | Defer to Phase 1.5 with read-only programmatic access first. |
| Guided SDLC planning and issue creation | Fits future Parity vision. | Turns Explore into Phase 2 workflow software before knowledge quality is validated. | Keep Explore read-only against VCS and focus on discovery, curation, and context. |
| Code generation or repository modification | AI feature pressure. | Blurs product boundary and increases safety concerns. | Explore organizes knowledge; future products may consume it to guide work. |
| Deep pipeline log intelligence in MVP | Could extract rich CI lessons. | Pipeline logs can be huge, noisy, provider-specific, and retention-sensitive. | Start with pipeline metadata and recurring failure summaries; defer deep log parsing. |
| Graph database as initial core store | Relationship-heavy domain. | Adds operational burden before relational access patterns are proven. | Use PostgreSQL, normalized relations, JSONB, pg_trgm, and pgvector first. |

## Deferred Phase 1.5 And Phase 2 Items

### Phase 1.5 Candidates

| Feature | Why Defer | Prerequisites | Complexity |
|---------|-----------|---------------|------------|
| MCP server exposure | Programmatic memory access is useful only after schema, source health, and curation semantics stabilize. | Stable memory APIs, auth model, repository access checks, confidence/source-health contracts. | HIGH |
| Organization-level memory aggregation | Cross-repo truth needs governance and dedupe across repository boundaries. | Single-repo extraction quality, memory relations, source health, owner/team model, access-control model. | HIGH |
| Memory promotion workflow | Teams will want to promote repo lessons to org standards. | Organization memory, role model, audit trail, conflict handling, curation history. | HIGH |
| Activity timeline for audit logging | Valuable for compliance and trust, but not required for first knowledge discovery loop. | Immutable curation events and scan events. | MEDIUM |
| Memory health scan automation | Manual health groups can ship earlier, while scheduled audits require operational maturity. | Source health checks, incremental scan cursors, stale/superseded detection, notification/report surface. | HIGH |
| Deep pipeline log parsing | Could extract flaky test and deployment lessons. | Pipeline metadata MVP, retention policy, log truncation strategy, provider-specific parsers. | HIGH |
| Onboarding briefing generation | Strong value, but depends on mature memory quality and grouping. | Memory Browser, timeline, source-backed memories, ownership notes, conventions, risks. | MEDIUM |
| Advanced analytics | Useful for leads and DevEx teams. | Sufficient scan volume, stable event/memory schema, aggregation semantics. | MEDIUM |
| Slack/Teams notifications | Helpful for maintenance workflows. | Health audit, curation workflows, team ownership, notification preferences. | MEDIUM |
| Graph database read model | May help relationship traversal later. | Proven need beyond PostgreSQL relations and indexes. | HIGH |

### Phase 2 Candidates

| Feature | Why Defer | Prerequisites | Complexity |
|---------|-----------|---------------|------------|
| Guided SDLC workflows | This is broader Parity planning scope, not Explore MVP. | Reliable repository memory, retrieval API, confidence, source health, organization memory. | HIGH |
| Issue creation and project management writes | Write operations need stronger governance and integration policies. | SDLC workflow design, provider write authorization, audit/approval model. | HIGH |
| Implementation planning grounded in memories | Valuable after Explore proves knowledge extraction. | Retrieval quality, memory relations, planning UX, evaluation fixtures. | HIGH |
| Proactive PR/MR guardrails | LORE-style conflict checks could become powerful. | Incremental scans, file-scope retrieval, memory relations, provider webhook integration, false-positive controls. | HIGH |
| CI/CD repair automation | Not core to codebase intelligence discovery. | Pipeline lessons, provider write permissions, repair workflow safety. | HIGH |
| Code generation or modifications | Product non-goal for Explore. | Separate safety model and explicit user intent. | HIGH |

## Deferred Within MVP: Build Later In The Same Milestone

These features are valuable, but Phase 1 should not start with them. They should follow after the source-artifact, extraction, and curation core works.

| Feature | Defer Until | Reason | Complexity |
|---------|-------------|--------|------------|
| Memory Overlay diagram view | Source-backed System Context diagram and memory attachment model exist. | Overlay depends on validated structural entities and memory-to-entity associations. | MEDIUM |
| Edge-level memory badges | Node badges and memory sources are stable. | Relationship evidence is harder than component evidence. | MEDIUM |
| Manual diagram regeneration | Diagram generation run model exists. | Useful after automatic generation has persisted validation/audit state. | LOW |
| PNG/SVG diagram export | Mermaid export and browser render are stable. | Nice UX, but not needed to prove repository knowledge. | LOW |
| Natural language search UI | Text/filter search and embeddings exist. | Semantic retrieval should be evaluated before presenting chat-like UX. | MEDIUM |
| Related memories panel | Memory relations and embeddings exist. | Needs dedupe/relation quality to avoid noisy recommendations. | MEDIUM |
| File coverage heatmap | Scope paths, churn, and source density are captured. | Useful trust signal, but not a prerequisite for first memory browsing. | MEDIUM |
| Retry failed agent from UI | Scan events, idempotent workers, and failure taxonomy exist. | Retrying without idempotency can duplicate candidates. | MEDIUM |
| Scan cancellation | Basic scan state machine and worker leases exist. | Valuable, but cancellation semantics need careful worker cleanup. | MEDIUM |
| Model/prompt diagnostics drawer | Extractor run metadata is persisted. | Important for debugging, but should be secondary to user-facing evidence. | LOW |

## Scaffold Cleanup Prerequisites

The current repository is a production-oriented scaffold, not a product implementation. These cleanup items should happen before feature routes depend on scaffold placeholders.

| Cleanup Prerequisite | Why It Matters | Blocks | Complexity |
|----------------------|----------------|--------|------------|
| Remove or replace stale "Items" frontend adapter assumptions | `frontend/src/api/items.ts` references generated SDK symbols that do not exist because the backend only exposes health/readiness. | Any real frontend API adapter pattern. | LOW |
| Replace placeholder sidebar/topbar navigation | Current shell has demo affordances rather than product routes. | Dashboard navigation, scan setup, repository overview. | LOW |
| Register real `/app` or dashboard routes intentionally | Architecture map notes `/app` is not currently registered. | Authenticated-feeling product workspace. | LOW |
| Establish domain router modules under `/api/v1` | Backend API namespace exists but has no product sub-routers. | Repositories, scans, memories, diagrams, search endpoints. | MEDIUM |
| Add first Alembic migration and model exports | No product ORM models exist yet. | Durable source artifacts, scans, memories, events. | MEDIUM |
| Regenerate shared OpenAPI client after backend endpoints | Frontend should import stable adapters over generated API, but generated API currently has health only. | Type-safe frontend/backend integration. | LOW |
| Create frontend API adapters by domain | Keeps pages insulated from generated SDK churn. | Repository setup, scan orchestration, memory browser, diagrams. | LOW |
| Define product route and shell metadata conventions | Prevents future route labels and breadcrumbs from being hardcoded ad hoc. | Multi-tab dashboard and scan workspace. | LOW |
| Remove landing-page assumptions from first app screen | Explore should open into a usable product workspace once routes exist. | Dashboard UX. | LOW |
| Add product-specific test fixtures | Extraction, confidence, source health, and dedupe need reproducible examples. | Safe iteration on AI-assisted extraction. | MEDIUM |

## Feature Dependencies

```text
Explicit VCS account connection
    └──requires──> Provider-neutral VCS adapter
                       └──enables──> Repository authorization
                                         └──enables──> Scan setup

Repository authorization + Source-type selection + Scan scope estimate
    └──requires──> Durable scan records
                       └──enables──> Initial bounded scan
                                         └──enables──> Incremental scans

Durable raw source artifact store
    ├──enables──> Source-backed memory evidence
    ├──enables──> Source health indicators
    ├──enables──> Diagram source validation
    └──enables──> Search and provenance UX

Source-backed memory evidence
    └──requires──> Memory candidates
                       └──requires──> Specialist extraction agents
                                           └──requires──> Provider-neutral artifact bundles

Memory candidates
    └──requires──> Memory validation
                       └──enables──> Computed confidence
                                       └──enables──> Active-by-default memories

Memory validation + Computed confidence + Source health
    └──enables──> Memory Browser
                     ├──enhanced-by──> Inline curation
                     ├──enhanced-by──> Bulk cleanup
                     └──enhanced-by──> "Why surfaced?" explanations

Memory candidates + Source artifacts
    └──requires──> Deduplication and reconciliation
                       ├──enables──> Merge duplicate memories
                       ├──enables──> Conflict relations
                       └──enables──> Decision Timeline

Scan records + Agent run records + Scan events
    └──enables──> Live Agent Orchestration View
                     ├──requires──> Snapshot + SSE delta API
                     ├──requires──> Grouped agent-type DAG
                     └──enhanced-by──> Candidate memory streaming

Repository structure map + Source artifacts + Validated memories
    └──enables──> Structured diagram graph
                     └──requires──> Validation feedback loop
                                         └──requires──> Deterministic Mermaid compiler
                                                             └──enables──> Architecture Diagram tab

Text indexes + Filters + Embeddings
    └──enables──> Search UX
                     ├──enables──> Memory Browser retrieval
                     ├──enables──> Pre-planning context workflow
                     └──future-enables──> MCP and guided SDLC workflows
```

### Dependency Notes

- **Source artifacts before memories:** A memory that only stores a URL string cannot support source health, evidence spans, confidence, dedupe, or audit. Durable artifacts are the trust substrate.
- **Validation before active-by-default:** Active-by-default is acceptable only if schema validation, source reference checks, and confidence calculation happen before activation.
- **Deduplication before bulk scale:** Initial scans can produce overlapping findings from code, PRs, reviews, commits, and docs. Without reconciliation, the dashboard will look noisy even if individual extractors work.
- **Scan events before orchestration UI:** The graph should observe persisted scan truth. Building the UI first risks a simulated experience that cannot survive reconnects.
- **Structured graph before Mermaid renderer:** GitDiagram's key lesson is that Mermaid should be compiled output. Parity needs graph nodes, edges, source refs, confidence, and validation state for product interactivity.
- **Search indexes before natural language UX:** Text/filter search should prove users can find memories; semantic retrieval can then add recall and conversational workflows.
- **Curation audit before confidence improvements:** Human edits and confirmations should feed future confidence but must be tracked as events, not silent overwrites.

## MVP Definition

### Launch With

- [ ] GitHub and GitLab account connection through explicit authorization.
- [ ] Repository and source-type authorization before scan start.
- [ ] Scan setup with default 3-month depth, source selection, scope estimate, and branch/default ref.
- [ ] Provider-neutral ingestion for code tree, PRs/MRs, reviews, issues, commits, docs/wiki, release notes, and pipeline metadata.
- [ ] PostgreSQL persistence for repositories, scans, source artifacts, scan events, agent runs, memory candidates, memories, memory sources, curation events, diagram views, graph nodes, and graph edges.
- [ ] Durable scan event stream with snapshot plus SSE delta reconnection.
- [ ] Grouped Agent Orchestration View with orchestrator, ingestion, source analysis agents, memory structuring, dedupe/confidence, diagram agent, and indexing nodes.
- [ ] Typed memory extraction for at least decisions, rejected approaches, patterns, review rules, bug lessons, conventions, risks, and architecture constraints.
- [ ] Source-backed evidence model with source health indicators and clickable provider-neutral links.
- [ ] Computed Low/Medium/High confidence with stored reason components.
- [ ] Deduplication and reconciliation service that can merge duplicates and record conflicts.
- [ ] Active-by-default validated memories with visible uncertainty.
- [ ] Inline curation actions: dismiss, edit, flag, merge, confirm, and supersede.
- [ ] Bulk cleanup by type, scope, confidence, status, source type, and source health.
- [ ] Repository Overview, Architecture Diagram, Memory Browser, and Decision Timeline tabs.
- [ ] Full-text search and filters over memory content, type, status, confidence, source type, source health, scope, date, and repository.
- [ ] pgvector embeddings persisted for semantic retrieval groundwork, even if the first UX emphasizes filters and text search.
- [ ] Auto-generated immutable Mermaid System Context diagram from a validated structured graph.
- [ ] Diagram node sidebar with source refs, confidence, attached memories, incoming/outgoing relationships, and VCS actions.
- [ ] Mermaid export for external editing or docs embedding.
- [ ] Incremental scan cursors for new PRs/MRs, issues, commits, docs, and code changes.

### Add After Core Validation

- [ ] Additional diagram views: Module Flow, Data Flow, Deployment, and Memory Overlay.
- [ ] Edge-level memory badges and relationship evidence sidebars.
- [ ] Related memories panel based on scope overlap, relations, and embeddings.
- [ ] "Why surfaced?" panel on search results and memory recommendations.
- [ ] Memory health dashboard for stale, source-missing, orphaned, disputed, and low-confidence groups.
- [ ] File/module coverage and source-density views.
- [ ] Manual diagram regeneration with generation audit history.
- [ ] Scan cancellation and retry failed agent actions.
- [ ] Natural language query box once retrieval quality is evaluated.
- [ ] Onboarding briefing generated from source-backed memories.
- [ ] Export memory sets to Markdown/JSON for docs and debugging.

### Future Consideration

- [ ] MCP server for IDE/AI clients after memory contracts stabilize.
- [ ] Organization-level memory and promotion workflows.
- [ ] Cross-repo deduplication and governance.
- [ ] Scheduled memory health audits and notifications.
- [ ] Proactive PR/MR guardrails and conflict warnings.
- [ ] Guided SDLC planning that consumes Explore memories.
- [ ] Deep pipeline log intelligence and CI/CD repair suggestions.
- [ ] Enterprise RBAC, SSO, advanced analytics, and team-level policy controls.
- [ ] Graph database read model if PostgreSQL relations prove insufficient for traversal-heavy features.

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| Explicit VCS authorization | HIGH | HIGH | P1 |
| Repository/source authorization | HIGH | HIGH | P1 |
| Provider-neutral adapter | HIGH | HIGH | P1 |
| Source artifact persistence | HIGH | HIGH | P1 |
| Scan setup with 3-month default | HIGH | MEDIUM | P1 |
| Durable scan records and cursors | HIGH | HIGH | P1 |
| Scan event snapshot plus SSE | HIGH | HIGH | P1 |
| Grouped orchestration DAG | HIGH | HIGH | P1 |
| Typed memory candidates | HIGH | HIGH | P1 |
| Evidence spans and source links | HIGH | HIGH | P1 |
| Source health indicators | HIGH | HIGH | P1 |
| Computed confidence | HIGH | HIGH | P1 |
| Memory validation | HIGH | MEDIUM | P1 |
| Deduplication and reconciliation | HIGH | HIGH | P1 |
| Active-by-default memories | HIGH | MEDIUM | P1 |
| Inline curation | HIGH | HIGH | P1 |
| Memory Browser | HIGH | HIGH | P1 |
| Repository Overview | HIGH | MEDIUM | P1 |
| Decision Timeline | HIGH | MEDIUM | P1 |
| Architecture Diagram System Context | HIGH | HIGH | P1 |
| Deterministic Mermaid compiler | HIGH | MEDIUM | P1 |
| Full-text filters/search | HIGH | MEDIUM | P1 |
| Bulk cleanup | MEDIUM | MEDIUM | P1 |
| Incremental scans | HIGH | HIGH | P1 |
| Semantic embeddings | MEDIUM | MEDIUM | P2 |
| Multiple diagram views | MEDIUM | HIGH | P2 |
| Edge memory badges | MEDIUM | MEDIUM | P2 |
| Memory health dashboard | MEDIUM | HIGH | P2 |
| File/module coverage view | MEDIUM | MEDIUM | P2 |
| Natural language query UX | MEDIUM | MEDIUM | P2 |
| Onboarding briefing | MEDIUM | MEDIUM | P2 |
| MCP server | HIGH | HIGH | P3 |
| Organization memory | HIGH | HIGH | P3 |
| Guided SDLC workflows | HIGH | HIGH | P3 |
| Deep pipeline log parsing | MEDIUM | HIGH | P3 |

**Priority key:**

- P1: Required for a credible Explore MVP.
- P2: Add after core extraction, curation, and dashboard workflows are validated.
- P3: Strategic but should wait for Phase 1.5 or Phase 2.

## Inspiration Repo Feature Implications

### GitDiagram To Parity-Explore

| GitDiagram Pattern | Keep | Change For Parity |
|--------------------|------|-------------------|
| Two-pass generation: explanation then graph | Use a diagram brief before graph creation. | Inputs should be `structure_map + dependency_edges + ownership + selected_memories + source_artifacts`, not only file tree and README. |
| Structured graph before Mermaid | Make typed graph the canonical diagram artifact. | Add source refs, memory refs, node/edge confidence, relation types, view types, and provenance validation. |
| Validation and retry loop | Validate and feed back errors before accepting graph. | Add provenance, confidence, view-budget, source-health, and provider-link validation. |
| Deterministic Mermaid compilation | Compile Mermaid locally after graph validation. | Use compilers per view type and avoid model-authored click directives. |
| Mermaid syntax validation | Validate before render. | Also persist browser render failures keyed by diagram view, Mermaid hash, browser, and viewport class. |
| Streaming generation stages | Show progress during long-running work. | Map stages to Agent Orchestration View events, not raw graph JSON in the main UX. |
| Pan/zoom diagram renderer | Useful interaction pattern. | Node/edge click should open Parity detail sidebars first; VCS links are secondary actions. |
| Object artifact cache | Useful idea of reopening past diagrams. | Store relational graph, source, validation, and Mermaid data in PostgreSQL. |

### LORE To Parity-Explore

| LORE Pattern | Keep | Change For Parity |
|--------------|------|-------------------|
| Institutional memory as lifecycle | Preserve extraction, enforcement, curation, retrieval, health, and onboarding concepts. | MVP should implement discovery/curation first; guardrails and onboarding can follow. |
| Memory index by path | Use path/module scoping for targeted lookup. | Implement as indexed relational tables, not wiki markdown. |
| Decision/noise rubric | Strong extractor quality guardrail. | Turn prompt rules into schemas, validators, and eval fixtures. |
| Code intelligence before discussion summarization | Important for repos with weak PR culture. | Label code-inferred memories clearly and cap confidence unless corroborated. |
| Confidence categories | Useful user mental model. | Compute confidence from deterministic factors and store explanations. |
| Reply-driven curation | Good compact workflow concept. | Translate to UI actions: confirm, supersede, accidental violation, needs discussion, merge duplicate. |
| Health audit | Essential trust maintenance. | Build manual health groups first, then scheduled audits later. |
| Synthetic memory trust failure | Critical warning. | Tag synthetic/demo memories, exclude them from repository truth by default, and block High confidence for unresolved sources. |

### bleachAgentBuilder To Parity-Explore

| Agent Graph Pattern | Keep | Change For Parity |
|---------------------|------|-------------------|
| React Flow graph with custom node types | Good basis for live orchestration canvas. | Use `@xyflow/react`, typed node data, and Parity's design system. |
| Orchestrator plus specialist agents | Matches PRD's Extraction Orchestrator and analysis agents. | Backend services own real scan lifecycle; UI observes persisted state. |
| Agent/tool visual distinction | Useful for processing nodes versus external sources. | Source/tool nodes should represent GitHub/GitLab/docs/pipelines/PostgreSQL, while agent nodes represent grouped workers. |
| Right-side selected-node panel | Directly maps to scan detail UX. | Sidebar should be read-only execution detail, not editable agent config. |
| Project stats cards | Useful counter pattern. | Counters should be server-derived and snapshot-safe. |
| Strict config schemas | Useful validation pattern. | Apply to scan plans, event payloads, agent outputs, and graph schemas. |
| Process-local session state | Do not use. | Persist scans, events, agent runs, counters, cursors, and outputs in PostgreSQL. |
| Simulated progress | Do not use. | All progress must come from durable backend events. |

## Dashboard UX Requirements

### Repository Overview

- Show repositories with provider, default branch/ref, authorization status, selected sources, last scan, current scan status, and memory counts.
- Include source health summary: verified, missing, stale, private unavailable, synthetic, unknown.
- Include confidence summary by Low/Medium/High and memory type.
- Provide scan setup and rescan actions with source-type toggles and depth.
- Transition into Agent Orchestration View when a scan is running.

### Agent Orchestration View

- Use a grouped DAG with stable stage-based layout: sources on the left, agent groups in the middle, outputs on the right.
- Include top counters: artifacts discovered, artifacts processed, memories extracted, decisions, patterns, risks, warnings/errors, elapsed time, active workers.
- Show statuses: queued, running, waiting, retrying, completed, errored, skipped, cancelled.
- Show "last event" and heartbeat so rate-limit waits and slow work are not confused with dead scans.
- Sidebar sections: header, inputs, progress, outputs, entities scanned, structured logs, provenance preview, diagnostics.
- Candidate memories shown live must be labeled as candidates until validation/dedupe finishes.
- Support SSE reconnect and snapshot refresh without resetting graph viewport or selected node.

### Memory Browser

- Default to active memories, while making flagged, removed, edited, and superseded states discoverable.
- Filters should include repository, type, status, confidence band, source health, source type, scope/module/path, owner, artifact date, scan date, and text query.
- Cards need summary, rationale preview, type, status, confidence, source chips, evidence count, scope, last seen, and inline actions.
- Detail drawer should include evidence snippets/spans, source links, confidence reason, related memories, curation history, and retrieval explanation.
- Bulk actions should be possible after filtering or selecting.

### Architecture Diagram

- MVP should ship System Context first while graph schema supports multiple views.
- View selector should later include System Context, Modules, Data Flow, Deployment, and Memory Overlay.
- Nodes should show type, confidence/source-health badges, and memory count.
- Edges should show relation type and confidence; edge memory badges can follow after MVP core.
- Clicking a node or edge opens an in-app sidebar. Source navigation happens from explicit actions.
- Export Mermaid should be visible but secondary.
- Diagram generation failures should show actionable categories rather than generic errors.

### Decision Timeline

- Show decision, rejected approach, pattern, architecture constraint, bug lesson, and risk memories chronologically.
- Default row content should be title plus a short summary.
- Expansion should show rationale, source artifacts, confidence reasons, relation/supersession state, and curation history.
- Timeline should support filtering by module, type, confidence, source health, and date range.
- Superseded or conflicting memories should be visibly linked rather than hidden.

### Storage And Search UX

- Search results should show why a result matched: text match, semantic match, scope match, source overlap, or related memory.
- Exact filters and source-health filters should be more prominent than chat-like natural language search at first.
- Semantic search should be used for recall and related-memory suggestions after evaluation.
- Users should be able to inspect source artifacts directly from memory, diagram, timeline, and orchestration surfaces.
- Empty states should distinguish "not scanned", "scan failed", "no evidence found", "source unauthorized", and "low confidence only".

## Extraction And Prompting Workflow Requirements

| Workflow | Feature Implication | Complexity | Notes |
|----------|---------------------|------------|-------|
| Artifact bundle construction | Agents receive provider-neutral bundles, not raw provider tool access. | HIGH | Improves authorization, retries, pagination, rate-limit handling, and repeatability. |
| Strict JSON extractor outputs | Candidate memories should be schema-validated before persistence. | HIGH | Include memory type, summary, rationale, scope, trigger conditions, source refs, evidence spans, signal type, confidence factors, duplicates, contradictions. |
| Decision/noise rubric | Extractors should know what not to emit. | MEDIUM | Exclude approvals, LGTM, routine fixes, bot comments, pure style nits unless repeated as review rules. |
| Source span capture | Users need to verify evidence quickly. | HIGH | Store comment IDs, diff ranges, file line ranges, issue paragraphs, commit SHAs, doc anchors where possible. |
| Confidence computation | Backend computes final confidence after extraction. | HIGH | AI can propose factors; deterministic service assigns band and reasons. |
| Deduplication candidate hints | Extractors can suggest duplicates, but reconciliation decides. | MEDIUM | Prevent one extractor from overwriting another's evidence or curated memory. |
| Contradiction detection | Conflicting memories need explicit relation, not silent merge. | HIGH | Store `conflicts_with` and surface in timeline/browser. |
| Prompt/schema versioning | Future audits need to know how a memory was produced. | MEDIUM | Store extractor version, prompt version, model, schema version, run ID, and raw response hash. |
| Evaluation fixtures | Extraction quality must be testable. | HIGH | Include noisy MR discussions, weak code inference, duplicated decisions, missing sources, source renames, contradictions, and semantic equivalence cases. |

## Sources

- `.planning/PROJECT.md` - project scope, active requirements, non-goals, constraints, and decisions.
- `docs/PRD-PARITY-EXPLORE-1.md` - product requirements, MVP acceptance criteria, human control model, extraction pipeline, dashboard, storage, and open question answers.
- `.planning/codebase/ARCHITECTURE.md` - current scaffold boundaries, extension points, missing product functionality, stale item caveats, and generated API pattern.
- `.planning/research/source-repos/GITDIAGRAM.md` - diagram generation pipeline, structured graph, validation, Mermaid compilation, streaming, rendering, storage, and Parity implications.
- `.planning/research/source-repos/INSTITUTIONAL_MEMORY.md` - LORE memory lifecycle, extraction patterns, confidence, source health, deduplication, curation, health audit, and pitfalls.
- `.planning/research/source-repos/AGENT_GRAPH.md` - React Flow agent graph, orchestration concepts, event schema, scan state, UX, and risks.
- `.codex/get-shit-done/templates/research-project/FEATURES.md` - required research output structure.

---
*Feature research for: Parity-Explore*
*Researched: 2026-05-16*
