# Source Repository Analysis: Agent Graph and Orchestration

**Primary source:** `vivek100/bleachAgentBuilder`
**Source URL:** https://github.com/vivek100/bleachAgentBuilder
**Called-out file:** `frontend/components/agent-graph.tsx`
**Snapshot inspected:** `main` at commit `c7c8f6ab4d959db9f958361c96b6b86024675723`
**Tree SHA:** `86c42cc66c1a6121851091d6a71c558820917b0a`
**Commit date:** 2025-06-24T00:13:20Z
**Repository metadata observed:** public, TypeScript primary language, 30 stars, 21 forks, pushed 2025-06-24, GitHub `updated_at` 2026-04-29
**Parity context:** Parity-Explore is currently a React/Vite/FastAPI/PostgreSQL scaffold. The orchestration view, VCS ingestion, memory extraction, streaming scan events, dashboard, and domain persistence are not implemented yet.

## Executive Takeaway

`bleachAgentBuilder` is most useful as a product-shape reference, not as implementation code to copy. Its strongest reusable ideas are the typed "agent project config" contract, the separation between an orchestrator and specialist agents, the React Flow canvas with distinct agent/tool node classes, and the side-panel interaction model that binds graph selection to editable detail. Those map well to Parity-Explore's live Agent Orchestration View, especially if Parity treats nodes as grouped agent-type workers rather than one node per repository artifact.

The repo is weaker as a production reference. The README describes REST and WebSocket layers, but the inspected tree does not contain a FastAPI or WebSocket implementation. The frontend also imports missing `@/lib/*` modules, so parts of the Next.js app are not runnable from the snapshot without additional code. The backend stores session/config state in a process-local dictionary, which would fail Parity's needs for long-running scans, resumability, reconnect recovery, auditability, and provenance.

For Parity-Explore, adapt the conceptual graph and workflow vocabulary while designing the runtime from first principles: durable scan records, append-only events, per-agent run state, typed extraction outputs, resumable workers, and a frontend event reducer that can rebuild the graph from persisted snapshots plus streamed deltas.

## Repository Snapshot

### Purpose

`bleachAgentBuilder` presents itself as an AI-powered agent generation platform built on Google's Agent Development Kit. The product flow is: user describes an agent in natural language, a meta-agent analyzes requirements, plans architecture, creates agent/tool configs, validates the project, then generates Python ADK code. The README describes a frontend chat and graph interface plus a backend meta-agent system (`README.md:1-16`, `README.md:159-175`).

### Likely Stack

Implemented or declared stack:

| Layer | Source repo stack | Evidence | Parity implication |
|---|---|---|---|
| Frontend framework | Next.js 15, React 19, Tailwind 3, Radix/shadcn style components | `frontend/package.json`; `frontend/app/page.tsx:1-39` | Parity should not adopt Next.js from this repo. Keep existing React 19 + Vite stack. |
| Graph canvas | `reactflow` package with custom node types, handles, controls, minimap, background | `frontend/components/agent-graph.tsx:6-18`, `frontend/components/agent-graph.tsx:178-196` | Use current React Flow package `@xyflow/react`, since current docs import from `@xyflow/react` rather than old `reactflow`. |
| Backend agent framework | Google ADK concepts: `LlmAgent`, `AgentTool`, `FunctionTool`, specialized sub-agents | `agent_generator_with_config/meta_agent/agent.py:20-40`, `agent_generator_with_config/meta_agent/agent.py:44-73` | Useful as orchestration vocabulary, but Parity's worker execution can be internal services rather than ADK agents. |
| Backend validation | Pydantic models plus custom referential validation | `agent_generator_with_config/config_schema.py:20-31`, `agent_generator_with_config/config_schema.py:45-100`, `agent_generator_with_config/config_schema.py:103-144` | Strong pattern for Parity's scan graph schema and event payload validation. |
| Session state | Process-local dictionary keyed by `session_id` | `agent_generator_with_config/meta_agent/tools/config_merger.py:26-28`, `agent_generator_with_config/meta_agent/tools/config_merger.py:30-81` | Must not be copied. Parity needs PostgreSQL-backed sessions/scans. |
| API / streaming | README claims REST and WebSocket progress | `README.md:31-32`, `README.md:127-154` | Treat as aspiration only. No implementation was found in inspected code. |

Current React Flow docs checked through Context7 confirm the maintained import path is `@xyflow/react` and the same controlled `nodes` / `edges`, custom node, `Background`, `MiniMap`, `Controls`, and `fitView` patterns remain valid. That matters because `bleachAgentBuilder` uses the older `reactflow` package name in `frontend/components/agent-graph.tsx:6-18`.

### Major Files Inspected

Frontend:

- `frontend/components/agent-graph.tsx` - React Flow graph construction, custom agent/tool nodes, selection callback.
- `frontend/types/agent-config.ts` - TypeScript graph/config shape for agents, tools, built-in tool types, graph node/edge types.
- `frontend/components/agent-config.tsx` - Graph page wrapper, selected-node side panel, save/download actions, project statistics.
- `frontend/components/app-preview.tsx` - Simulated build progress, tab switch between chat and config, download entrypoint.
- `frontend/components/chat-interface.tsx` and `frontend/components/agent-chat.tsx` - Chat panel patterns and loading indicators.
- `frontend/app/page.tsx` - Landing-to-chat-to-preview state transition.
- `frontend/package.json` - declared frontend dependencies.

Backend / orchestration:

- `agent_generator_with_config/meta_agent/agent.py` - ADK orchestrator assembled with specialist agents and config/codegen tools.
- `agent_generator_with_config/meta_agent/prompts.py` - step-by-step orchestration prompt, JSON contract prompts, agent/tool builder prompts.
- `agent_generator_with_config/meta_agent/sub_agents/*.py` - requirements analyzer, architecture planner, agent builder, prompt builder, tool builder.
- `agent_generator_with_config/meta_agent/tools/config_merger.py` - mutable session config management and build context helpers.
- `agent_generator_with_config/meta_agent/tools/code_generator.py` - validates config, generates code, summary, project config, quick-start script.
- `agent_generator_with_config/config_schema.py` - Pydantic schema and graph referential validation.
- `agent_generator_with_config/code_generator.py` - deterministic config-to-code generator and dependency-order sorting.
- `agent_generator_with_config/test_configs.py` and `enhanced_test_configs.py` - sample graph shapes and tool patterns.
- `agent_generator_with_config/meta_agent/README.md` - intended architecture, workflow, and future enhancements.

## Agent Graph UI Structure

### Graph Library and Pattern

The graph component uses React Flow as a controlled canvas. It imports `ReactFlow`, `Node`, `Edge`, `useNodesState`, `useEdgesState`, `Controls`, `Background`, `MiniMap`, `Handle`, and `Position` from `reactflow`, then imports the stylesheet directly (`frontend/components/agent-graph.tsx:6-18`). It registers custom node renderers through `nodeTypes`, with `agent` and `tool` keys mapped to local components (`frontend/components/agent-graph.tsx:78-81`).

Parity should adapt the same high-level pattern:

- Keep graph state controlled by React state or a store, since streaming events will mutate node status, counters, edge activity, and selected-node details.
- Register node renderers outside the component or memoize them, matching current React Flow guidance, to avoid unnecessary re-renders.
- Use `Controls`, `MiniMap`, `Background`, and `fitView` for scan visibility, but make the minimap optional on small screens.
- Prefer `@xyflow/react` over `reactflow` for a new implementation, since current React Flow docs use `@xyflow/react`.

### Node Types

The source repo has two node categories:

- Agent node: renders an icon based on ADK agent type, displays label and truncated description, has top target and bottom source handles (`frontend/components/agent-graph.tsx:23-56`).
- Tool node: renders as a green tool card, displays label and truncated description, and only exposes a top target handle (`frontend/components/agent-graph.tsx:59-75`).

The agent icon mapping distinguishes `llm_agent`, `sequential_agent`, `parallel_agent`, and `loop_agent` (`frontend/components/agent-graph.tsx:25-38`). The underlying TS type model uses the same four enum values (`frontend/types/agent-config.ts:1-6`).

Parity can map this into grouped extraction workers:

| Source pattern | Parity adaptation |
|---|---|
| `llm_agent` icon | Analysis worker group: Code Analysis, PR/MR Analysis, Review Comment Analysis, Issue Analysis, Commit Analysis, Pipeline Metadata, Docs/Wiki Analysis, Diagram Agent, Deduplication Agent. |
| `sequential_agent` icon | Stage aggregator or coordinator node, such as Ingestion -> Extraction -> Structuring -> Deduplication -> Presentation. |
| `parallel_agent` icon | Fan-out group where many artifacts are processed concurrently under one visible node. |
| `loop_agent` icon | Retry/refinement loop, such as diagram validation feedback or memory dedupe consolidation. |
| `tool` node | External capability or data source, such as GitHub API, GitLab API, repository clone, commit graph, docs source, PostgreSQL, vector index. |

Parity's graph should not render a node for each PR, issue, commit, file, or comment. The PRD explicitly says the orchestration graph groups by agent type. The source repo's agent/tool distinction is useful because Parity can keep agent nodes as processing responsibility and tool/source nodes as dependencies, but detailed artifact lists belong in the sidebar.

### Node and Edge State

`AgentGraph` derives all nodes and edges from `AgentProjectConfig` on every config change (`frontend/components/agent-graph.tsx:92-168`). It builds:

- Agent nodes from `config.agents`, giving the main agent a fixed top position and visual ring (`frontend/components/agent-graph.tsx:96-113`).
- Tool nodes from `config.tools`, placed in a lower grid (`frontend/components/agent-graph.tsx:116-132`).
- Sub-agent edges from each agent's `sub_agents`, styled blue and labeled `sub-agent` (`frontend/components/agent-graph.tsx:134-146`).
- Tool edges from each agent's `tools`, styled green, dashed, and labeled `uses` (`frontend/components/agent-graph.tsx:148-159`).

This is fine for static configuration, but Parity needs event-driven state. Use the source pattern as a projection step, not the source of truth:

```text
scan snapshot + streamed events
  -> reducer updates agent group state, counters, selected details
  -> graph selector projects nodes and edges
  -> React Flow renders controlled canvas
```

The projection should compute positions from stable graph topology and should not reset layout on every event. In the source component, `generateGraph` replaces every node and edge on config changes, which can cause selection/layout churn during high-frequency updates. Parity should preserve node IDs, positions, selected node, and viewport while updating nested `data`.

### Layout

The source layout is a simple hand-coded grid:

- Main agent: fixed at approximately top center.
- Other agents: three columns below the main agent.
- Tools: four columns in a lower band.

Evidence: the source computes agent positions with index modulo arithmetic and a special case for `config.main_agent` (`frontend/components/agent-graph.tsx:99-106`), while tool positions use a four-column grid (`frontend/components/agent-graph.tsx:117-125`).

Parity should start with deterministic layered layout, but the topology differs:

```text
Extraction Orchestrator
  -> Ingestion Coordinator
  -> parallel grouped source agents
  -> Memory Structuring
  -> Deduplication / Confidence Scoring
  -> Diagram Generation
  -> Dashboard Indexing / Presentation
```

Recommended Parity layout:

- Use fixed columns by scan stage, not freeform placement.
- Use rows by source category inside each stage.
- Keep an "external sources" lane on the left: GitHub/GitLab, repository clone, docs/wiki, pipelines.
- Keep "outputs" on the right: candidate memories, validated memories, Mermaid diagrams, search indexes.
- Animate active edges only for the selected scan or selected node to reduce visual noise.

### Interactions

The source graph handles node click by splitting node IDs on the first hyphen and passing the decoded name/type to a parent callback (`frontend/components/agent-graph.tsx:170-176`). The parent component stores an `editingState` and opens a right-side panel (`frontend/components/agent-config.tsx:50-72`, `frontend/components/agent-config.tsx:195-207`).

The detail panel pattern is directly reusable, but the content should change:

| Source sidebar field | Parity sidebar field |
|---|---|
| Name and description | Agent group name, current status, current stage, heartbeat. |
| Type badge | Agent type, scan phase, retry policy, concurrency mode. |
| Model and instructions | Prompt version, model/provider if AI-backed, extraction contract version. |
| Tools badges | Source types and dependencies used by this agent. |
| Sub-agent badges | Downstream and upstream graph dependencies. |
| Tool imports/dependencies/code | Recent events, current artifact, outputs, errors, provenance links. |

The source also has a top tab split between Graph View and Project Settings (`frontend/components/agent-config.tsx:161-185`), a download button (`frontend/components/agent-config.tsx:168-172`), and simple stats cards for total agents/tools/dependencies (`frontend/components/agent-config.tsx:459-478`). Parity can adapt the stats pattern for live counters: memories extracted, decisions found, artifacts scanned, errors, warnings, and elapsed time.

## Agent Builder and Orchestration Patterns

### Orchestrator as Explicit Workflow Owner

The backend creates a main `agent_creator_orchestrator` that owns the flow: analyze requirements, plan architecture, build each agent, build tools, and generate code (`agent_generator_with_config/meta_agent/agent.py:44-53`). It exposes specialist agents as `AgentTool`s and mutable config/codegen functions as `FunctionTool`s (`agent_generator_with_config/meta_agent/agent.py:54-73`).

Parity should mirror the boundary even if it does not use ADK:

- `ScanOrchestrator` owns scan lifecycle and durable state transitions.
- Specialist workers own one analysis domain each.
- Tools/source adapters are plain provider abstractions, not graph nodes with business state.
- The orchestration view observes lifecycle state, it does not drive the worker model.

This boundary matters because Parity needs retries, cancellation, resumability, and audit logs. The UI should never infer scan truth from local visual state.

### Prompted Workflow Contract

The source orchestrator prompt is highly prescriptive. It enumerates workflow stages, requires a consistent session ID, instructs the orchestrator to build all planned agents and tools, and says to proceed step-by-step without waiting for confirmation (`agent_generator_with_config/meta_agent/prompts.py:17-103`). The specialist prompts ask for exact JSON outputs for requirements and architecture (`agent_generator_with_config/meta_agent/prompts.py:105-154`), then break agent and tool building into one-unit-at-a-time tasks (`agent_generator_with_config/meta_agent/prompts.py:156-226`).

Adaptation for Parity:

- Use strict agent output schemas for candidate memories, source spans, confidence factors, and graph updates.
- Make every specialist output include `scan_id`, `agent_run_id`, `source_artifact_ids`, and `schema_version`.
- Keep prompts narrow: one worker extracts one memory category or artifact family, not a broad "analyze everything" prompt.
- Use a "smaller high-confidence set is better than many weak guesses" instruction from Parity's PRD as a global extraction policy.
- Emit structured progress events from every stage rather than freeform status strings.

Do not copy the source prompt text. The reusable idea is the explicit contract: strict order, same session ID, complete planned work, and structured outputs.

### Config as a Durable Intermediate Representation

The source repo has parallel frontend/backend config schemas:

- TypeScript `AgentProjectConfig` models project metadata, main agent, agents, tools, requirements, and environment variables (`frontend/types/agent-config.ts:40-50`).
- Python `AgentProjectConfig` uses Pydantic with the same conceptual fields (`agent_generator_with_config/config_schema.py:82-100`).
- Validation verifies the main agent exists, sub-agent references resolve, tool references resolve, LLM agents have model/instruction, composite agents have sub-agents, and tools have required fields (`agent_generator_with_config/config_schema.py:103-144`).

This is one of the best patterns to adapt. Parity needs a durable intermediate representation for scan topology and extraction state:

```text
ScanPlan
  scan_id
  repository_id
  source_selection
  default_depth
  agent_groups
  dependencies
  expected_artifact_counts
  schema_version

AgentGroupRun
  agent_run_id
  scan_id
  agent_type
  status
  inputs_summary
  counters
  current_artifact
  outputs_preview
  error_summary
```

Unlike `bleachAgentBuilder`, this IR must be persisted, versioned, and queryable. It should be stored before workers begin so reconnecting clients can rebuild the graph before new stream events arrive.

### Build Context Tracking

`config_merger.py` initializes a `build_context` alongside project config, including requirements analysis, architecture plan, agents/tools to build, and current agent/tool being built (`agent_generator_with_config/meta_agent/tools/config_merger.py:71-78`). It later exposes `update_build_context` to update those fields (`agent_generator_with_config/meta_agent/tools/config_merger.py:676-728`). The meta-agent README also says sessions track requirements analysis, architecture plan, current config state, build context/progress, and generated files (`agent_generator_with_config/meta_agent/README.md:145-154`).

Parity should adapt this as durable scan context:

- Current cursor per source adapter: last PR, last commit, last issue page, last pipeline page.
- Current worker cursor: current artifact ID, entity path, retry attempt, started-at timestamp.
- Totals and estimates: discovered count, queued count, processed count, emitted memories, confidence buckets.
- Artifacts seen: stable source artifact IDs and content hashes.
- Provenance context: exact source spans and provider URLs attached to candidate memories.

### Deterministic Generation After AI Planning

The source uses AI for planning/config construction but deterministic code for validation and generation. `generate_agent_code` retrieves the stored config, parses it through Pydantic, runs custom validation, then calls `AgentCodeGenerator` (`agent_generator_with_config/meta_agent/tools/code_generator.py:75-124`). The lower-level generator creates files from config and sorts agent definitions so sub-agents are emitted before parents (`agent_generator_with_config/code_generator.py:188-225`).

Parity should use the same "AI proposes, deterministic system commits" split:

- AI workers propose candidate memories, confidence factors, scopes, and evidence.
- Deterministic services validate schema, normalize source references, enforce confidence rules, deduplicate, and persist.
- The frontend receives validated events from the backend, not raw model output.

### Supported Agent Types as Lifecycle Semantics

The source supports LLM, sequential, parallel, and loop agents in both TS and Python schemas (`frontend/types/agent-config.ts:1-6`, `agent_generator_with_config/config_schema.py:25-31`). The code generator emits different ADK classes for sequential, parallel, and loop agents (`agent_generator_with_config/code_generator.py:227-239`, `agent_generator_with_config/code_generator.py:277-316`).

Parity can use these as UI semantics even if backend workers are not ADK:

- Sequential: stages with hard dependencies.
- Parallel: fan-out over source categories or artifact batches.
- Loop: retry, validation, dedupe, or diagram correction loops.
- LLM: extraction worker that may call an AI model.
- Tool/source: VCS API, repository clone, pipeline metadata, wiki/docs, database write.

## Patterns to Adapt for Parity-Explore

### 1. Grouped Agent-Type DAG

Use the source's graph generation idea, but build nodes from Parity's scan plan rather than a generated agent config. Each node represents a stable agent group and carries roll-up counters. The graph should be comprehensible for repositories with thousands of artifacts.

Recommended initial nodes:

| Node ID | Label | Stage | Inputs |
|---|---|---|---|
| `orchestrator` | Extraction Orchestrator | control | repository authorization, source selection, scan depth |
| `ingestion` | VCS Ingestion | ingestion | GitHub/GitLab adapters |
| `code_analysis` | Code Analysis | extraction | repository tree, file summaries, dependency graph |
| `pr_analysis` | PR/MR Analysis | extraction | PR/MR metadata, descriptions, diffs |
| `review_analysis` | Review Comment Analysis | extraction | review comments, approvals, change requests |
| `issue_analysis` | Issue Analysis | extraction | issues, labels, linked PRs |
| `commit_analysis` | Commit Analysis | extraction | commits, messages, touched files |
| `pipeline_analysis` | Pipeline Metadata Analysis | extraction | pipeline/job metadata |
| `docs_analysis` | Docs and Wiki Analysis | extraction | markdown docs, wiki pages, releases |
| `memory_structuring` | Memory Structuring | normalization | raw candidate findings |
| `dedupe_confidence` | Deduplication and Confidence | normalization | candidate memories, source graph |
| `diagram_agent` | Diagram Agent | presentation | structural map, memory associations |
| `indexing` | Search and Dashboard Indexing | presentation | validated memories, diagrams |

Keep the graph static for a given scan plan, then update node statuses and counters. This avoids visual churn while preserving user trust.

### 2. Node Detail Sidebar

Adapt the source's selected-node panel pattern from `AgentConfig` (`frontend/components/agent-config.tsx:195-207`). The Parity sidebar should have read-only operational detail first, with curation/edit actions kept for memory cards later in the dashboard.

Recommended sidebar sections:

- Header: agent group name, status, health, elapsed time, current retry.
- Inputs: source categories, artifact counts, provider cursor, scan depth.
- Progress: current artifact, processed/queued totals, heartbeat, last event time.
- Outputs: candidate memories, confidence buckets, emitted diagram fragments, dedupe decisions.
- Entities scanned: virtualized list of files, PRs, issues, commits, pipelines, docs.
- Logs: structured event stream with filters for `progress`, `memory_extracted`, `warning`, `error`.
- Provenance preview: source links for outputs produced by the selected agent.

The source panel edits agent config. Parity's panel should inspect live execution. Editing running pipeline definitions would be risky for MVP.

### 3. Counters as First-Class Graph Data

The source has project statistics cards for total agents, tools, and dependencies (`frontend/components/agent-config.tsx:459-478`). Parity should promote this into a persistent scan summary:

- Memories extracted.
- Decisions found.
- Patterns identified.
- Risks and bug lessons found.
- Artifacts discovered.
- Artifacts processed.
- Active workers.
- Errors and warnings.
- Low/Medium/High confidence counts.

Counters should be derived server-side and included in periodic snapshot events so reconnecting clients do not have to replay an unbounded event stream to show accurate totals.

### 4. Streaming Logs with Snapshot + Delta

The README claims WebSocket progress to the graph and editor (`README.md:149-154`), but no implementation was found. Parity should implement the real version:

```text
GET /api/v1/scans/{scan_id}
  -> durable snapshot: scan, agent_runs, counters, latest events cursor

GET /api/v1/scans/{scan_id}/events?after=<event_id>
  -> SSE stream of typed events

Frontend reducer:
  on snapshot: replace scan state
  on event: apply typed delta if event_id is newer
  on disconnect: reconnect with last_event_id
  on terminal state: close stream and keep snapshot query fresh
```

SSE is likely enough for MVP because the scan UI mostly receives server events and sends only explicit commands such as cancel/retry. WebSocket can come later if interactive worker control becomes necessary.

### 5. Memory Extraction Events

The source's config tools return JSON strings with the tool name, input, result, and timestamp for many operations (`agent_generator_with_config/meta_agent/tools/config_merger.py:98-103`, `agent_generator_with_config/meta_agent/tools/config_merger.py:205-210`). Parity should formalize that into event envelopes:

```text
ScanEvent
  event_id
  scan_id
  agent_run_id
  sequence
  event_type
  created_at
  payload_schema_version
  payload
```

Important event types:

- `scan_created`
- `agent_group_queued`
- `agent_group_started`
- `agent_progress`
- `artifact_discovered`
- `artifact_started`
- `artifact_completed`
- `memory_candidate_extracted`
- `memory_validated`
- `memory_deduplicated`
- `diagram_candidate_generated`
- `diagram_validated`
- `agent_warning`
- `agent_error`
- `agent_retry_scheduled`
- `agent_completed`
- `scan_completed`
- `scan_failed`
- `scan_cancelled`

For `memory_candidate_extracted`, payload should include memory type, summary, confidence band, source artifact IDs, source spans, scope, and extraction rationale. Candidate memories can appear incrementally in the selected node sidebar before the final Memory Browser is fully populated.

### 6. Prompt Techniques

Useful prompt ideas from the source:

- Require exact JSON from analysis/planning agents (`agent_generator_with_config/meta_agent/prompts.py:105-154`).
- Separate "what the user wants" analysis from "how to build it" planning (`agent_generator_with_config/meta_agent/prompts.py:123-154`).
- Build one agent/tool at a time to keep outputs scoped (`agent_generator_with_config/meta_agent/prompts.py:156-226`).
- Include edge cases and error handling in generated agent instructions (`agent_generator_with_config/meta_agent/prompts.py:175-193`).
- Keep agent roles distinct and avoid unnecessary agents (`agent_generator_with_config/meta_agent/prompts.py:150-154`).

Parity-specific adaptation:

```text
For each source artifact batch:
  extract only memories supported by evidence
  output strict JSON
  include exact source references
  include confidence factors
  include why this is not duplicate of known candidates when known
  emit no memory when evidence is weak
```

## Patterns to Avoid or Change

### Avoid Process-Local Session State

The source stores session data in `_config_storage`, a module-level dictionary (`agent_generator_with_config/meta_agent/tools/config_merger.py:26-28`). That can work for a demo, but Parity scans can outlive a process, need reconnect support, and must survive worker restarts. Store scan state in PostgreSQL tables and use row-level state transitions.

### Avoid Client-Side Simulation as Product State

The frontend simulates build progress and AI responses through missing `@/lib/mock-api` imports (`frontend/components/app-preview.tsx:7`, `frontend/components/chat-interface.tsx:10`, `frontend/components/agent-chat.tsx:10`). `AppPreview` increments a progress bar and flips `isComplete` at 100 percent (`frontend/components/app-preview.tsx:27-42`, `frontend/types/index.ts:8-12`). Parity must never fake scan progress except in storybook/demo fixtures. Users are specifically watching for "is it stuck?" trust signals.

### Avoid README-Only API Claims

The README shows REST and WebSocket architecture and a sequence where progress is pushed to the frontend (`README.md:31-32`, `README.md:127-154`), but code search did not find FastAPI route/server implementation in the inspected source. Treat this as product aspiration, not a proven implementation pattern.

### Avoid Regenerating the Entire Graph on Every Update

The source rebuilds all nodes and edges from config whenever `config` changes (`frontend/components/agent-graph.tsx:92-168`). Parity will receive frequent streaming events, so full rebuilds can reset selection, viewport, and layout. Use a reducer and selectors that update only changed node data while preserving graph instance state.

### Avoid Weak Type Safety

The source uses `any` in React node data and `Record<string, any>` in TS config (`frontend/components/agent-graph.tsx:24`, `frontend/types/agent-config.ts:37`). Parity coding standards explicitly reject `any`. Define discriminated unions for graph nodes and event payloads.

### Avoid Unvalidated String ID Parsing

The source decodes node IDs by splitting on `-` (`frontend/components/agent-graph.tsx:170-173`). This can break when IDs contain hyphens. Parity should store `node.data.entityId` and `node.data.entityType` explicitly, and use stable database IDs or enum IDs.

### Avoid Non-Durable Output Files as Scan Truth

The source writes generated files and summaries to disk as final output (`agent_generator_with_config/meta_agent/tools/code_generator.py:126-180`). Parity's scan output is not code files. Persist memories, artifacts, diagrams, event logs, and audit history in PostgreSQL, with provider URLs and content hashes for provenance.

### Avoid Ambiguous Error Handling

Many source functions catch exceptions and return JSON with `success: false` (`agent_generator_with_config/meta_agent/tools/config_merger.py:105-116`, `agent_generator_with_config/meta_agent/tools/code_generator.py:198-209`). Parity needs structured failure codes, retryability, severity, agent status impact, user-facing message, and internal diagnostic fields.

## Concrete Parity-Explore Feature Implications

### Backend Event Schema

Define a strict event model early. The orchestration UI depends on it, and it also becomes audit/provenance infrastructure.

Recommended tables:

| Table | Purpose |
|---|---|
| `scans` | One scan request, authorization scope, selected sources, status, started/completed timestamps. |
| `scan_source_cursors` | Per-provider/source cursor for resumability and incremental scans. |
| `scan_agent_runs` | One row per grouped agent-type node in the DAG. |
| `scan_events` | Append-only ordered event log for streaming, replay, audit, and reconnect. |
| `source_artifacts` | PRs, issues, commits, files, docs, pipelines with provider IDs and content hashes. |
| `memory_candidates` | Raw extracted candidates before validation/dedupe. |
| `memories` | Active/default memories after validation, confidence, dedupe, and status assignment. |
| `memory_sources` | Many-to-many evidence links with source spans and provider URLs. |
| `scan_counters` | Materialized counters per scan and per agent group. |

Recommended event envelope:

```text
event_id: UUID or monotonic bigint
scan_id: UUID
agent_run_id: UUID nullable
event_type: enum
sequence: bigint
created_at: timestamptz
payload_schema_version: int
payload: jsonb
source_artifact_id: UUID nullable
correlation_id: UUID
retry_of_event_id: UUID nullable
```

Recommended status enums:

```text
ScanStatus = pending | planning | running | cancelling | completed | failed | cancelled
AgentRunStatus = queued | running | waiting | retrying | completed | errored | skipped | cancelled
ArtifactStatus = discovered | queued | processing | processed | failed | skipped
```

### Backend Worker Lifecycle

Use the source's ordered workflow, but make the lifecycle resumable:

```text
start_scan(repository, source_selection):
  create scan row
  create scan plan and agent_run rows
  append scan_created and agent_group_queued events
  enqueue ingestion job

worker(agent_run_id):
  claim run with lease
  append agent_group_started
  while artifacts remain:
    persist cursor before external side effects when possible
    append artifact_started
    extract candidates
    validate and persist candidates
    append memory_candidate_extracted / artifact_completed
    update counters
  append agent_completed
  enqueue downstream ready runs
```

Failure model:

- Retry transient provider/model/network failures with bounded backoff.
- Mark artifact-level failures without failing the whole scan when a source item is malformed or inaccessible.
- Fail the scan only for authorization loss, repository unavailable, schema corruption, or unrecoverable infrastructure errors.
- Persist `last_heartbeat_at` and worker lease owner so the UI can distinguish slow work from a dead worker.

### Frontend State

Parity should use a scan-specific client store plus TanStack Query for snapshots:

```text
TanStack Query:
  useScan(scanId) -> durable snapshot
  useScanEvents(scanId, afterEventId) -> SSE subscription

Reducer state:
  scan
  agentRunsById
  nodesById
  edgesById
  counters
  selectedNodeId
  eventCursor
  sidebarEventsByAgentRunId
```

Graph node data should be typed:

```text
AgentGraphNodeData
  kind: "agent_group"
  agentType
  label
  status
  counters
  currentArtifactLabel
  confidenceCounts
  lastEventAt
  health

SourceGraphNodeData
  kind: "source"
  provider
  sourceType
  discoveredCount
  processedCount
```

Use immutable updates because React Flow requires new node objects for changed data, per current docs. Do not recreate every node on each stream event.

### Storage and Provenance

The orchestration view should be backed by the same provenance model as memories:

- Every candidate memory event should link to persisted `source_artifacts`.
- Every source artifact should include provider, external ID, URL, type, title, timestamps, content hash, and scan ID.
- Every extraction event should include the agent run and prompt/schema version used.
- Store raw model output separately from normalized memory where feasible, but hide it from default UI.
- Store enough event history to replay a scan in the UI after completion.

This creates a clean bridge from orchestration trust to dashboard trust: users can click from a live event to a candidate memory to its exact source.

### UX

Borrow:

- Canvas + right sidebar interaction.
- Top counters for graph-level context.
- Separate agent/source visual styles.
- Hover/selected node emphasis.
- Minimap and controls for orientation.
- Tabs or segmented controls for graph/log/details views.

Change:

- Use work-focused styling aligned with Parity's existing Vite/Tailwind/shadcn scaffold, not the source repo's card-heavy demo layout.
- Avoid a marketing-style "agent builder" preview. The orchestration view should be the default scan screen.
- Keep graph nodes compact and stable. Put verbose detail in the sidebar.
- Show "last event X seconds ago" and heartbeat warnings to address stuck-scan anxiety.
- Provide user actions: cancel scan, retry failed agent, copy diagnostic ID, open source artifact, open extracted memory.

Suggested first viewport:

```text
Header: repository, branch/default ref, scan status, elapsed time, cancel/retry
Counter strip: memories, decisions, patterns, risks, artifacts processed, warnings/errors
Main: React Flow grouped DAG
Right sidebar: selected node details, live events, outputs, source artifacts
Footer/status: connection state, last event, event cursor
```

## Compatibility With Parity's Existing Stack

Parity already uses React 19, Vite 8, Tailwind 4, shadcn/Radix, TanStack Query, React Router, FastAPI, SQLAlchemy async, Alembic, PostgreSQL, and generated OpenAPI clients. Keep those boundaries.

Recommended additions:

- `@xyflow/react` for the DAG canvas.
- A small SSE client wrapper or native `EventSource` for scan events.
- A frontend reducer/store local to the orchestration route. Zustand is optional; start with React reducer if scope stays contained.
- Backend `scan_events` endpoint using FastAPI `StreamingResponse` or an SSE response helper.
- PostgreSQL JSONB payloads for evolving event payloads, with typed Pydantic validation at ingress.

Do not adopt:

- Next.js.
- `reactflow` old package name.
- Process-local Python session dicts.
- Generated code download concepts.
- The source repo's missing `frontend/lib` API layer.

## Open Questions and Risks

### Open Questions

- Should MVP use SSE only, or does cancellation/retry require WebSocket from day one? Recommendation: SSE plus REST commands for MVP.
- How granular should events be for large repositories? Recommendation: event every meaningful state change plus periodic counter snapshots, not every token or every file line.
- Should graph layout be fixed by stage or computed by a layout engine? Recommendation: fixed stage layout for MVP because grouped nodes are known.
- How much sidebar history should be retained client-side? Recommendation: cap per-agent visible events and rely on paginated event history for full logs.
- How should AI prompt/schema versions be displayed to users? Recommendation: include in diagnostics and provenance detail, not primary UI.
- Can diagram generation run before all memory extraction is complete? Recommendation: yes for a structural draft, but final diagram validation should run after relevant memory associations exist.

### Risks

- Over-streaming can degrade frontend performance and database size. Use event batching or coalesced progress snapshots for high-volume artifact loops.
- Under-streaming can make users think the scan is stuck. Emit heartbeats or `agent_progress` events with current artifact/cursor.
- Graphs can become misleading if node status is derived only in the browser. Persist authoritative status server-side.
- Candidate memories shown live can change after dedupe. Label them as candidates until validation/dedupe completes.
- Retrying an agent without idempotent writes can duplicate memories. Use artifact IDs, extraction run IDs, and dedupe keys.
- Provider rate limits can create long pauses. Surface rate-limit wait state explicitly in agent status.
- A static grouped DAG may hide important skew, such as one PR analysis worker lagging on a huge PR. Show artifact-level detail in the sidebar without expanding the graph.

## Source Confidence

| Claim area | Confidence | Notes |
|---|---|---|
| Graph component structure | High | Directly inspected `frontend/components/agent-graph.tsx`. |
| Frontend detail sidebar pattern | High | Directly inspected `frontend/components/agent-config.tsx`. |
| Backend meta-agent composition | High | Directly inspected `meta_agent/agent.py` and sub-agent files. |
| Pydantic config validation | High | Directly inspected `config_schema.py`. |
| REST/WebSocket implementation | Low | README claims it, but no implementation was found in the inspected source tree. |
| Frontend runnable completeness | Low | Multiple imports reference `@/lib/*`, while no `frontend/lib` directory was present in the archive tree. |
| Current React Flow package recommendation | High | Verified against current React Flow docs via Context7, which use `@xyflow/react`. |

## Source Citations

- `README.md:31-32` - README architecture claims REST and WebSocket.
- `README.md:127-154` - README sequence claims WebSocket progress to frontend.
- `README.md:159-175` - README feature list for backend and frontend.
- `README.md:177-201` - README project structure.
- `README.md:299-316` - README supported agent and tool types.
- `frontend/package.json` - Next.js, React 19, `reactflow`, Radix, Tailwind dependencies.
- `frontend/app/page.tsx:8-39` - landing/chat/preview view state.
- `frontend/components/agent-graph.tsx:6-18` - React Flow imports and stylesheet.
- `frontend/components/agent-graph.tsx:23-81` - custom agent/tool node renderers and node type registry.
- `frontend/components/agent-graph.tsx:88-168` - graph derivation from config.
- `frontend/components/agent-graph.tsx:170-196` - node click handling and canvas controls.
- `frontend/components/agent-config.tsx:24-48` - config fetch state.
- `frontend/components/agent-config.tsx:50-72` - selected node to editing/detail state.
- `frontend/components/agent-config.tsx:74-134` - save/download actions.
- `frontend/components/agent-config.tsx:161-207` - graph/settings tabs and sidebar shell.
- `frontend/components/agent-config.tsx:260-348` - sidebar details for tools/sub-agents/code.
- `frontend/components/agent-config.tsx:459-478` - project statistics cards.
- `frontend/components/app-preview.tsx:18-42` - simulated build progress state.
- `frontend/components/chat-interface.tsx:38-56` - simulated initial AI response flow.
- `frontend/types/agent-config.ts:1-17` - agent and built-in tool enums.
- `frontend/types/agent-config.ts:19-50` - TypeScript config interfaces.
- `frontend/types/agent-config.ts:52-70` - graph node/edge interfaces.
- `frontend/types/index.ts:8-12` - simple app progress state.
- `agent_generator_with_config/config_schema.py:25-31` - Python agent type enum.
- `agent_generator_with_config/config_schema.py:45-100` - Pydantic config models.
- `agent_generator_with_config/config_schema.py:103-144` - custom config validation.
- `agent_generator_with_config/meta_agent/agent.py:44-73` - orchestrator with sub-agents and tools.
- `agent_generator_with_config/meta_agent/prompts.py:17-103` - orchestrator workflow prompt.
- `agent_generator_with_config/meta_agent/prompts.py:105-154` - requirements and architecture JSON prompts.
- `agent_generator_with_config/meta_agent/prompts.py:156-226` - agent, prompt, and tool builder prompts.
- `agent_generator_with_config/meta_agent/sub_agents/requirements_analyzer.py:20-29` - requirements analyzer agent.
- `agent_generator_with_config/meta_agent/sub_agents/architecture_planner.py:20-29` - architecture planner agent.
- `agent_generator_with_config/meta_agent/sub_agents/agent_builder.py:25-39` - agent builder with prompt builder and config tools.
- `agent_generator_with_config/meta_agent/sub_agents/tool_builder.py:23-36` - tool builder with config tools.
- `agent_generator_with_config/meta_agent/tools/config_merger.py:26-28` - in-memory session storage.
- `agent_generator_with_config/meta_agent/tools/config_merger.py:30-81` - project/session config creation.
- `agent_generator_with_config/meta_agent/tools/config_merger.py:599-728` - config summary and build-context updates.
- `agent_generator_with_config/meta_agent/tools/code_generator.py:75-124` - config retrieval, parse, validation, and generation.
- `agent_generator_with_config/meta_agent/tools/code_generator.py:126-180` - summary/config/quick-start output files.
- `agent_generator_with_config/meta_agent/tools/code_generator.py:277-370` - validation tool.
- `agent_generator_with_config/code_generator.py:188-225` - dependency-order sorting for agent definitions.
- `agent_generator_with_config/code_generator.py:227-239` - agent type dispatch.
- `agent_generator_with_config/code_generator.py:277-316` - sequential, parallel, and loop generation.
- `agent_generator_with_config/test_configs.py:29-78` - simple research agent with search/page tools.
- `agent_generator_with_config/test_configs.py:143-215` - sequential document-processing pattern.
- `agent_generator_with_config/meta_agent/README.md:7-17` - meta-agent architecture tree.
- `agent_generator_with_config/meta_agent/README.md:28-41` - workflow stages.
- `agent_generator_with_config/meta_agent/README.md:145-154` - session management expectations.
- Context7 React Flow docs for current package/import and controlled graph patterns: `/websites/reactflow_dev`.
- Context7 Google ADK Python docs for current agent/tool/runner concepts: `/websites/google_github_io_adk-docs_api-reference_python`.
