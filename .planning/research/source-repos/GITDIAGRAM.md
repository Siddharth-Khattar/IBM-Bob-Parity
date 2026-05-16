# GitDiagram Source Repository Analysis

**Primary repo:** `https://github.com/ahmedkhaleel2004/gitdiagram`
**Snapshot inspected:** `3e4ca5fc92dcb599c08937c8b09c710f8e2beb8a` from `main`, fetched 2026-05-16
**Research focus:** Diagramming inspiration for Parity-Explore's auto-generated Mermaid architecture diagrams
**Confidence:** High for implementation patterns visible in repository files, medium for production behavior not directly executed

## Executive Takeaway

GitDiagram is valuable less because of its UI polish and more because it separates "understand the repo" from "draw the diagram." The core pipeline does not ask an LLM to emit Mermaid directly. It fetches a thin repository snapshot, streams an architecture explanation, asks for constrained graph JSON, validates that graph against the file tree, compiles Mermaid locally, validates Mermaid syntax, then stores a successful artifact and a slim terminal audit. That staged approach is the strongest pattern to adapt.

Parity-Explore should keep the same high-level decomposition but replace almost every data source boundary. GitDiagram is optimized for instant public GitHub diagrams from `default_branch`, recursive file tree, and README only. Parity needs authorized GitHub and GitLab providers, persistent source artifacts, extracted memories, confidence, provenance, multiple diagram views, and source-linked nodes and edges. In practice, Parity should treat GitDiagram's graph intermediate and validation loop as inspiration, while treating its repository ingestion and artifact storage model as too shallow for our product.

The most important product lesson is that generated Mermaid should be treated as a compiled artifact, not the source of truth. Parity should persist a structured diagram graph with node provenance, edge provenance, confidence signals, view type, generation inputs, validation results, and Mermaid output. Mermaid is then a renderer/export format.

## Repository Snapshot

### Purpose

GitDiagram turns a GitHub repository into an interactive architecture diagram. Its README describes instant visualization, clickable components, OpenAI/OpenRouter generation, and Mermaid copy or PNG export as the core feature set (`README.md:8`, `README.md:16`, `README.md:17`, `README.md:18`, `README.md:19`). It also advertises the "replace `hub` with `diagram`" route concept (`README.md:10`), while the inspected code primarily routes by `/:username/:repo` and parses owner/repo input in the frontend.

### Likely Stack

The repository is a mixed Next.js and FastAPI product:

- Frontend and in-repo backend: Next.js, React, TypeScript, Tailwind, shadcn/Radix-style primitives, Mermaid, ELK layout, OpenAI SDK, R2 SDK, Upstash, PostHog (`package.json:25`, `package.json:26`, `package.json:27`, `package.json:38`, `package.json:39`, `package.json:41`, `package.json:43`).
- External generation backend: FastAPI with Python, OpenAI SDK, requests, boto3, PyJWT, Uvicorn, and Api-Analytics (`backend/pyproject.toml:5`, `backend/pyproject.toml:7`, `backend/pyproject.toml:8`, `backend/pyproject.toml:9`, `backend/pyproject.toml:10`, `backend/pyproject.toml:11`, `backend/pyproject.toml:13`, `backend/pyproject.toml:14`).
- Storage: Cloudflare R2 for successful artifacts and Upstash Redis for terminal failures and quota, per README and implementation (`README.md:23`, `README.md:24`, `README.md:25`, `README.md:35`, `README.md:36`, `src/server/storage/diagram-state.ts:35`, `src/server/storage/diagram-state.ts:49`, `src/server/storage/diagram-state.ts:123`).
- AI provider abstraction: OpenAI by default, optional OpenRouter, with model selection in env (`README.md:26`, `README.md:37`, `src/server/generate/openai.ts:14`, `src/server/generate/openai.ts:38`).

This is not a monorepo package architecture. It is a Next app plus a separately deployable FastAPI backend, with duplicated generation logic in TypeScript and Python.

### Major Directories and Files Inspected

**Frontend and route handlers**

- `src/app/[username]/[repo]/page.tsx` - repository page, cached public state, metadata.
- `src/app/[username]/[repo]/repo-page-client.tsx` - client orchestration between cached state, generation, loading UI, Mermaid rendering, export, API key dialog.
- `src/app/api/generate/stream/route.ts` - Next.js streaming generation endpoint.
- `src/app/api/generate/cost/route.ts` - Next.js cost-estimation endpoint.
- `src/features/diagram/api.ts` and `src/features/diagram/sse.ts` - backend selection, SSE fetch, buffered parsing.
- `src/hooks/useDiagram.ts` and `src/hooks/diagram/useDiagramStream.ts` - generation state machine.
- `src/components/mermaid-diagram.tsx`, `src/components/mermaid-diagram-toolbar.tsx`, `src/components/loading.tsx`, `src/components/generation-audit-panel.tsx`, `src/components/main-card.tsx`.

**Generation core**

- `src/server/generate/github.ts` - GitHub metadata, recursive tree, README ingestion.
- `src/server/generate/prompts.ts` - explanation prompt and graph prompt.
- `src/features/diagram/graph.ts` - graph schema and generation audit types.
- `src/server/generate/graph.ts` - graph validation and Mermaid compilation.
- `src/server/generate/openai.ts` - streaming and structured OpenAI Responses API usage.
- `src/server/generate/mermaid-validator.ts` - server-side Mermaid parse validation.
- `src/server/generate/cost-estimate.ts`, `src/server/generate/pricing.ts`, `src/server/generate/complimentary-gate.ts`.

**FastAPI equivalent**

- `backend/app/routers/generate.py` - generation stream and cost route.
- `backend/app/services/github_service.py` - GitHub API ingestion with PAT and GitHub App auth.
- `backend/app/services/graph_service.py` - Python graph schema, validation, Mermaid compilation.
- `backend/app/services/openai_service.py` - Python OpenAI Responses API wrapper.
- `backend/app/services/mermaid_service.py`, `backend/scripts/validate_mermaid.mjs`, `backend/lib/mermaid-validator.ts`.
- `backend/app/services/diagram_state_repository.py` - R2/Upstash persistence and quota.

**Tests**

- `src/server/generate/graph.test.ts`, `src/hooks/diagram/useDiagramStream.test.ts`, `src/components/mermaid-diagram.test.ts`.
- `backend/tests/test_generate_router.py`, `backend/tests/test_graph_service.py`, `backend/tests/test_mermaid_service.py`, `backend/tests/test_github_service.py`, `backend/tests/test_complimentary_gate.py`, `backend/tests/test_pricing.py`.

## Diagram Generation Flow

### 1. Input Discovery

GitDiagram discovers exactly three high-signal repository inputs:

- Repository metadata from `https://api.github.com/repos/{owner}/{repo}` to get default branch, privacy, and stars (`src/server/generate/github.ts:90`, `src/server/generate/github.ts:100`, `src/server/generate/github.ts:107`).
- Recursive Git tree from `git/trees/{branch}?recursive=1`, filtered against noisy dependencies, binary-ish assets, caches, and some lockfiles (`src/server/generate/github.ts:30`, `src/server/generate/github.ts:60`, `src/server/generate/github.ts:122`, `src/server/generate/github.ts:129`).
- README from the GitHub README API, with base64 decoding (`src/server/generate/github.ts:143`, `src/server/generate/github.ts:149`, `src/server/generate/github.ts:160`).

The Next implementation fetches tree and README concurrently after metadata resolution (`src/server/generate/github.ts:167`, `src/server/generate/github.ts:180`). The FastAPI implementation adds stronger large-repo defenses: it checks the GitHub tree `truncated` flag, caps included file-tree characters, caps README bytes, and supports PAT, env PAT, or GitHub App installation auth (`backend/app/services/github_service.py:12`, `backend/app/services/github_service.py:13`, `backend/app/services/github_service.py:14`, `backend/app/services/github_service.py:75`, `backend/app/services/github_service.py:150`, `backend/app/services/github_service.py:184`, `backend/app/services/github_service.py:197`, `backend/app/services/github_service.py:208`).

**Parity implication:** This is a useful minimal fallback, but not enough for Parity. Our PRD says the diagram should synthesize code structure, module boundaries, dependencies, services, and extracted intelligence from PRs, decisions, reviews, and issues, not just the file tree (`docs/PRD-PARITY-EXPLORE-1.md:198`). Parity's active requirements also include VCS authorization, source-type selection, provider abstraction, source artifacts, confidence, and PostgreSQL-backed persistence (`.planning/PROJECT.md:26`, `.planning/PROJECT.md:27`, `.planning/PROJECT.md:28`, `.planning/PROJECT.md:30`, `.planning/PROJECT.md:41`).

### 2. Cost and Admission

GitDiagram estimates generation cost before sending the long generation stream. The estimate counts or approximates input tokens for the explanation prompt and graph prompt, assumes output caps, and returns a cost summary (`src/app/api/generate/stream/route.ts:306`, `src/app/api/generate/stream/route.ts:321`, `src/app/api/generate/stream/route.ts:338`). It gates free generations by estimated token size and daily complimentary quota (`src/app/api/generate/stream/route.ts:374`, `src/app/api/generate/stream/route.ts:383`, `src/app/api/generate/stream/route.ts:422`, `src/app/api/generate/stream/route.ts:448`).

The OpenAI wrapper can use the Responses input token count endpoint when available and falls back to a conservative local estimate (`src/server/generate/openai.ts:66`, `src/server/generate/openai.ts:263`). This matters because GitDiagram is public and cost-constrained.

**Parity implication:** Keep admission control, but shift it from public cost protection to scan-planning protection. Estimate repository scan cost by selected source types, artifact counts, token budget, and expected extraction agents. Since Parity scans authorized repositories and stores source-backed memories, the user-facing estimate should be "scan scope and time" rather than just dollars.

### 3. Explanation Pass

GitDiagram's first LLM pass is intentionally not graphical. The system prompt asks the model to explain the repository architecture from `<file_tree>` and `<readme>`, identify subsystems, flows, and boundaries, avoid Mermaid/JSON, and not assume web-app conventions (`src/server/generate/prompts.ts:1`, `src/server/generate/prompts.ts:4`, `src/server/generate/prompts.ts:8`, `src/server/generate/prompts.ts:10`, `src/server/generate/prompts.ts:16`, `src/server/generate/prompts.ts:17`).

The stream route sends this prompt with `reasoningEffort: "medium"` and streams explanation chunks to the frontend as visible progress (`src/app/api/generate/stream/route.ts:491`, `src/app/api/generate/stream/route.ts:500`, `src/app/api/generate/stream/route.ts:504`, `src/app/api/generate/stream/route.ts:507`). It then extracts the tagged explanation and fails if the explanation is empty (`src/app/api/generate/stream/route.ts:532`, `src/app/api/generate/stream/route.ts:533`).

**Pattern to adapt:** Use a textual "diagram brief" stage before graph planning. This gives the model a chance to organize architectural intent before having to satisfy a strict schema. For Parity, that brief should be generated from a typed `RepositoryStructureMap`, `MemorySet`, `OwnershipMap`, and `ExternalIntegrationSet`, not raw file-tree text.

### 4. Structured Graph Planning

The second LLM pass receives the explanation, file tree, repo owner/name, and optional previous graph plus validation feedback (`src/server/generate/prompts.ts:25`, `src/server/generate/prompts.ts:28`, `src/server/generate/prompts.ts:33`, `src/server/generate/prompts.ts:34`). The prompt explicitly says the model must produce graph JSON, not Mermaid, and should prefer a crisp, high-signal overview over completeness (`src/server/generate/prompts.ts:36`, `src/server/generate/prompts.ts:37`, `src/server/generate/prompts.ts:42`, `src/server/generate/prompts.ts:44`, `src/server/generate/prompts.ts:51`, `src/server/generate/prompts.ts:64`).

The graph schema has `groups`, `nodes`, and `edges`, with caps: 10 groups, 34 nodes, 48 edges, 72-character labels/types, 240-character descriptions, 512-character paths, and 3 graph attempts (`src/features/diagram/graph.ts:7`, `src/features/diagram/graph.ts:8`, `src/features/diagram/graph.ts:9`, `src/features/diagram/graph.ts:10`, `src/features/diagram/graph.ts:12`, `src/features/diagram/graph.ts:13`, `src/features/diagram/graph.ts:14`). Nodes include a short label, freeform type, optional description, optional group, optional repo-relative path, and optional rendering shape (`src/features/diagram/graph.ts:37`, `src/features/diagram/graph.ts:40`, `src/features/diagram/graph.ts:46`, `src/features/diagram/graph.ts:47`, `src/features/diagram/graph.ts:48`). Edges include endpoints, optional label, optional description, and optional solid/dashed style (`src/features/diagram/graph.ts:51`, `src/features/diagram/graph.ts:54`, `src/features/diagram/graph.ts:60`).

The TypeScript backend uses OpenAI structured output parsing with `zodTextFormat`, so the model is constrained by the schema instead of parsed heuristically after the fact (`src/server/generate/openai.ts:285`, `src/server/generate/openai.ts:303`, `src/server/generate/openai.ts:311`, `src/server/generate/openai.ts:328`). The FastAPI backend mirrors the graph schema with Pydantic models (`backend/app/services/graph_service.py:1` through `backend/app/services/graph_service.py:62`).

**Pattern to adapt:** Parity should use an explicit intermediate graph schema as the system-of-record. It should be richer than GitDiagram's graph:

- `diagram_view`: `system_context`, `container`, `module`, `data_flow`, `agent_pipeline`, `deployment`, or `memory_overlay`.
- `node.kind`: module, service, package, datastore, external service, agent, pipeline, queue, docs area.
- `node.source_refs[]`: typed references to repository paths, symbols, PRs/MRs, issues, docs, commits, or extracted memories.
- `node.confidence`: computed from corroborating source artifacts.
- `node.scope`: file/directory/package/service ownership scope.
- `edge.source_refs[]`: source-backed evidence for the relationship.
- `edge.confidence`: not all relationships are equal.
- `edge.relation`: imports, calls, reads, writes, publishes, subscribes, deploys, owns, configures, learned-from.

### 5. Graph Validation and Retry

GitDiagram validates graph IDs, group references, node paths, and edge endpoints before compiling Mermaid (`src/server/generate/graph.ts:64`, `src/server/generate/graph.ts:72`, `src/server/generate/graph.ts:79`, `src/server/generate/graph.ts:85`, `src/server/generate/graph.ts:94`, `src/server/generate/graph.ts:104`). It formats issues as feedback and retries graph planning up to the schema cap (`src/server/generate/graph.ts:123`, `src/app/api/generate/stream/route.ts:549`, `src/app/api/generate/stream/route.ts:565`, `src/app/api/generate/stream/route.ts:609`, `src/app/api/generate/stream/route.ts:625`, `src/app/api/generate/stream/route.ts:626`, `src/app/api/generate/stream/route.ts:648`).

The test suite explicitly covers the invalid-path retry flow: first graph path is missing, validation fails, a retry emits a graph with a real path, and the stream completes (`backend/tests/test_generate_router.py:179`, `backend/tests/test_generate_router.py:246`, `backend/tests/test_generate_router.py:265`, `backend/tests/test_generate_router.py:298`, `backend/tests/test_generate_router.py:304`).

**Pattern to adapt:** This is directly useful. Parity should do validation at two levels:

1. Structural validation: graph schema, ID uniqueness, group membership, edge endpoints, Mermaid syntax.
2. Provenance validation: every non-external node and edge must map to known source artifacts. If a node claims a file, directory, symbol, or memory, that source must exist in the scan snapshot. If the edge represents a dependency or data flow, it needs either static evidence, extracted memory evidence, or a low-confidence flag.

### 6. Mermaid Compilation

GitDiagram compiles the valid graph to a Mermaid `flowchart TD` locally (`src/server/generate/graph.ts:264`, `src/server/generate/graph.ts:271`). It prefixes graph node IDs and group IDs to avoid Mermaid reserved-word collisions (`src/server/generate/graph.ts:192`, `src/server/generate/graph.ts:196`), emits subgraphs for groups (`src/server/generate/graph.ts:285`), emits Mermaid edges from graph edges (`src/server/generate/graph.ts:305`), and adds clickable GitHub URLs for nodes with paths (`src/server/generate/graph.ts:253`, `src/server/generate/graph.ts:259`, `src/server/generate/graph.ts:312`, `src/server/generate/graph.ts:317`). It also assigns deterministic tone classes by group (`src/server/generate/graph.ts:231`, `src/server/generate/graph.ts:240`, `src/server/generate/graph.ts:322`).

The compiler intentionally suppresses generic type text, adds short file-name hints for path-backed files, and keeps labels readable (`src/server/generate/graph.ts:131`, `src/server/generate/graph.ts:149`, `src/server/generate/graph.ts:170`, `src/server/generate/graph.ts:184`).

**Pattern to adapt:** Local compilation is the right boundary. Parity should never store LLM-authored Mermaid as primary truth. The Diagram Agent should output typed graph data; deterministic compilers should produce Mermaid for each supported view. That enables source badges, memory badges, multiple diagram layouts, linting, re-rendering, and migrations without regenerating from the model.

### 7. Mermaid Syntax Validation

After compiling Mermaid, GitDiagram validates syntax server-side before presenting it (`src/app/api/generate/stream/route.ts:698`, `src/app/api/generate/stream/route.ts:699`, `src/app/api/generate/stream/route.ts:700`). The Next validator bootstraps Mermaid in a server DOM using `linkedom` and DOMPurify, strips or validates click directives before parsing, and has a subprocess fallback for server-runtime Mermaid failures (`src/server/generate/mermaid-validator.ts:220`, `src/server/generate/mermaid-validator.ts:231`, `src/server/generate/mermaid-validator.ts:342`, `src/server/generate/mermaid-validator.ts:355`, `src/server/generate/mermaid-validator.ts:367`). The FastAPI backend shells to a Bun script that runs the same TypeScript validator, protected by a bounded semaphore and timeout (`backend/app/services/mermaid_service.py:8`, `backend/app/services/mermaid_service.py:9`, `backend/app/services/mermaid_service.py:18`, `backend/app/services/mermaid_service.py:24`, `backend/app/services/mermaid_service.py:28`).

**Pattern to adapt:** Parity should keep Mermaid syntax validation but avoid a mixed Python plus Bun runtime if possible. Since our scaffold already has FastAPI and React/Vite, a cleaner design is either:

- validate Mermaid with a small Node validation sidecar invoked by the backend job runner, or
- validate Mermaid in a dedicated TypeScript worker service if diagram compilation/rendering logic lives near the frontend package.

For MVP, a backend helper process is acceptable, but it should be an explicit subsystem with health checks, timeouts, and structured errors rather than an incidental script.

### 8. Streaming UX and Audit Trail

GitDiagram exposes generation as SSE. The stream emits stages like `started`, `explanation_sent`, `explanation_chunk`, `graph_sent`, `graph`, `graph_retry`, `graph_validating`, `diagram_compiling`, `complete`, and `error` (`src/hooks/diagram/useDiagramStream.ts:58`, `src/hooks/diagram/useDiagramStream.ts:81`, `src/hooks/diagram/useDiagramStream.ts:94`, `src/hooks/diagram/useDiagramStream.ts:117`). The hook keeps state, buffers explanation chunks, records cost summaries, graph attempts, validation errors, failure stages, and latest session audit (`src/hooks/diagram/useDiagramStream.ts:42`, `src/hooks/diagram/useDiagramStream.ts:67`, `src/hooks/diagram/useDiagramStream.ts:97`, `src/hooks/diagram/useDiagramStream.ts:118`).

The loading UI displays explanation text, graph JSON, graph attempts, latest raw graph output, validation feedback, and compiled Mermaid during generation (`src/components/loading.tsx:145`, `src/components/loading.tsx:172`, `src/components/loading.tsx:184`, `src/components/loading.tsx:203`, `src/components/loading.tsx:213`, `src/components/loading.tsx:221`). The error panel shows failure stage, diagnostics, cost summary, stage usage, graph attempts, graph JSON, and compiled Mermaid (`src/components/generation-audit-panel.tsx:25`, `src/components/generation-audit-panel.tsx:44`, `src/components/generation-audit-panel.tsx:51`, `src/components/generation-audit-panel.tsx:62`, `src/components/generation-audit-panel.tsx:73`, `src/components/generation-audit-panel.tsx:83`).

**Pattern to adapt:** The user should see stages and intermediate artifacts, but Parity should map these onto the existing PRD's Agent Orchestration View rather than a linear loading feed. The PRD already says users should see a DAG of extraction agents, live counters, node status, detail sidebar inputs/progress/outputs/entities, and backend lifecycle events via WebSocket or SSE (`docs/PRD-PARITY-EXPLORE-1.md:145`, `docs/PRD-PARITY-EXPLORE-1.md:149`, `docs/PRD-PARITY-EXPLORE-1.md:151`, `docs/PRD-PARITY-EXPLORE-1.md:153`, `docs/PRD-PARITY-EXPLORE-1.md:162`).

### 9. Rendering UX

GitDiagram renders Mermaid client-side with Mermaid's ELK layout plugin, `securityLevel: "loose"` for clickable nodes, HTML labels, light/dark theme variables, and hover styling for clickable nodes (`src/components/mermaid-diagram.tsx:257`, `src/components/mermaid-diagram.tsx:260`, `src/components/mermaid-diagram.tsx:265`, `src/components/mermaid-diagram.tsx:268`, `src/components/mermaid-diagram.tsx:270`, `src/components/mermaid-diagram.tsx:271`, `src/components/mermaid-diagram.tsx:297`). It renders into a hidden target first, then inserts the generated SVG and binds Mermaid click handlers (`src/components/mermaid-diagram.tsx:382`, `src/components/mermaid-diagram.tsx:384`, `src/components/mermaid-diagram.tsx:393`, `src/components/mermaid-diagram.tsx:399`, `src/components/mermaid-diagram.tsx:401`).

It supports fit-to-view, resize-aware layout, wheel zoom, trackpad pan, drag, and touch pinch gestures (`src/components/mermaid-diagram.tsx:331`, `src/components/mermaid-diagram.tsx:348`, `src/components/mermaid-diagram.tsx:365`, `src/components/mermaid-diagram.tsx:371`, `src/components/mermaid-diagram.tsx:446`, `src/components/mermaid-diagram.tsx:512`, `src/components/mermaid-diagram.tsx:577`). It also reports browser render errors back to persistence through `useDiagram` (`src/components/mermaid-diagram.tsx:405`, `src/components/mermaid-diagram.tsx:411`, `src/components/mermaid-diagram.tsx:415`, `src/hooks/useDiagram.ts:252`, `src/hooks/useDiagram.ts:260`).

**Pattern to adapt:** The pan/zoom and render-error persistence are worth adapting. Parity should change the interaction model: clicking nodes should open a right-side details panel first, with actions for "open source," "show memories," "copy source link," and "focus related view." Direct navigation to VCS is useful, but Parity's value is explaining why a component exists and what memories attach to it.

### 10. Storage and Cached State

GitDiagram persists successful state as one artifact with diagram, explanation, graph, generated timestamp, ownership of key usage, and slim session summary (`src/server/storage/diagram-state.ts:109`, `src/server/storage/diagram-state.ts:123`, `src/server/storage/diagram-state.ts:129`, `src/server/storage/diagram-state.ts:130`, `src/server/storage/diagram-state.ts:131`, `src/server/storage/diagram-state.ts:134`). It looks up stored successful artifacts first, then terminal failure summaries (`src/server/storage/diagram-state.ts:35`, `src/server/storage/diagram-state.ts:40`, `src/server/storage/diagram-state.ts:49`). Private artifacts are namespaced by HMAC of the provided GitHub token, while public artifacts are stored by normalized owner/repo (`src/server/storage/cache-key.ts:6`, `src/server/storage/cache-key.ts:10`, `src/server/storage/cache-key.ts:22`, `src/server/storage/cache-key.ts:34`, `src/server/storage/cache-key.ts:41`).

**Pattern to adapt:** The ability to reopen successful diagrams and show terminal failure state is useful. The object-storage shape is not suitable for Parity's query-heavy product. Parity's `.planning/PROJECT.md` already calls for PostgreSQL persistence of users, repositories, scans, memories, source artifacts, diagrams, audit history, trigram indexes, and vector embeddings (`.planning/PROJECT.md:41`). We should persist:

- `diagram_views`: repo id, scan id, view type, status, Mermaid, rendered snapshot metadata, compiler version.
- `diagram_nodes`: view id, stable node id, label, kind, group, confidence, primary source ref, entity id.
- `diagram_edges`: view id, source node, target node, relation, confidence.
- `diagram_node_sources` and `diagram_edge_sources`: many-to-many provenance to source artifacts and memories.
- `diagram_generation_runs`: prompt versions, model, inputs hash, attempts, validation feedback, cost, failure stage.

## Architectural Patterns Worth Adapting

### Structured Graph as the Primary Boundary

GitDiagram's graph schema acts as a clean contract between AI generation and rendering (`src/features/diagram/graph.ts:63`, `src/server/generate/graph.ts:264`). This should become a core Parity abstraction. The model generates a graph, validators check it, compilers produce Mermaid, and the UI renders Mermaid while still retaining graph semantics for interactivity.

### Two-Pass LLM Flow

The explanation pass reduces graph-planning ambiguity, while structured graph output reduces Mermaid fragility (`src/server/generate/prompts.ts:1`, `src/server/generate/prompts.ts:25`, `src/app/api/generate/stream/route.ts:490`, `src/app/api/generate/stream/route.ts:565`). Parity should evolve this into a three-stage flow:

1. Build a non-LLM structural map from parsed repo artifacts.
2. Ask the Diagram Agent for a typed diagram brief using structure plus memories.
3. Ask for typed graph views, validate them, then compile Mermaid locally.

### Validation Feedback Loop

GitDiagram's retry loop is a practical guardrail: previous graph and validation feedback are fed back to the model, then graph generation retries (`src/app/api/generate/stream/route.ts:549`, `src/app/api/generate/stream/route.ts:574`, `src/app/api/generate/stream/route.ts:575`, `src/app/api/generate/stream/route.ts:625`). Parity should use the same idea, but validation feedback should include provenance failures:

- missing source ref
- source ref exists but wrong type
- node not grounded in scan snapshot
- edge relation lacks evidence
- node is too broad for selected view
- graph exceeds view-specific complexity budget

### Compile Mermaid Locally

Local compilation gives deterministic link generation, classes, node labels, and Mermaid syntax (`src/server/generate/graph.ts:271`, `src/server/generate/graph.ts:312`, `src/server/generate/graph.ts:322`). Parity should use deterministic compilers per view type:

- system context compiler
- module graph compiler
- data-flow compiler
- extraction DAG compiler
- memory-overlay compiler

Each compiler should be testable without an LLM.

### Progressive, Transparent Generation

GitDiagram surfaces explanation chunks, graph attempts, validation feedback, and compiled Mermaid while generation runs (`src/hooks/diagram/useDiagramStream.ts:81`, `src/components/loading.tsx:172`, `src/components/loading.tsx:184`, `src/components/loading.tsx:213`). Parity already needs transparent scan orchestration (`.planning/PROJECT.md:33`, `.planning/PROJECT.md:34`, `.planning/PROJECT.md:84`). We can adapt the lifecycle model, but represent it in the agent DAG and detail sidebar.

### Render-Error Persistence

GitDiagram records browser render failures against the latest session audit (`src/server/storage/diagram-state.ts:160`, `src/server/storage/diagram-state.ts:176`, `src/server/storage/diagram-state.ts:188`). This is important because server-side Mermaid validation can pass while browser rendering fails due to layout, security level, click directives, or theme-specific issues. Parity should persist render errors too, keyed by diagram view, Mermaid hash, browser, and viewport class.

### Safe IDs and Label Hygiene

GitDiagram prefixes Mermaid node/group IDs to avoid reserved keyword collisions (`src/server/generate/graph.ts:192`, `src/server/generate/graph.ts:196`), suppresses generic types, and uses short file hints (`src/server/generate/graph.ts:131`, `src/server/generate/graph.ts:170`). This is a small but important polish layer. Parity should standardize generated node IDs and labels at the compiler layer, not leave them to LLM naming.

## Patterns to Avoid or Change for Parity

### Avoid File-Tree-Only Architecture Claims

GitDiagram's repo understanding comes from file paths and README (`README.md:68`, `src/server/generate/github.ts:115`, `src/server/generate/github.ts:143`). That is useful for quick visualization but insufficient for Parity, because our product's credibility depends on source-backed memories, decisions, rejected approaches, review rules, and confidence (`docs/PRD-PARITY-EXPLORE-1.md:123`, `docs/PRD-PARITY-EXPLORE-1.md:125`, `docs/PRD-PARITY-EXPLORE-1.md:133`). Parity should only show uncorroborated structural guesses as low-confidence or inferred.

### Avoid Single Monolithic Diagram Output

GitDiagram's prompt favors 14 to 24 nodes and one overview graph (`src/server/generate/prompts.ts:61`). Parity explicitly wants multiple distinct Mermaid views rather than one huge infinite-zoom diagram (`.planning/PROJECT.md:71`). We should not force every repo into one `flowchart TD`. The backend should generate a view set with a system context, module-level views, and focused relationship views.

### Avoid Direct Node Clicks as the Primary UX

GitDiagram emits Mermaid `click` directives directly to GitHub URLs (`src/server/generate/graph.ts:312`, `src/server/generate/graph.ts:317`). Parity needs clickable source-linked nodes, but also memory badges and edge memory surfacing (`docs/PRD-PARITY-EXPLORE-1.md:209`, `docs/PRD-PARITY-EXPLORE-1.md:211`, `docs/PRD-PARITY-EXPLORE-1.md:213`, `docs/PRD-PARITY-EXPLORE-1.md:214`). In Parity, click should select a node in our app, while secondary actions navigate to GitHub/GitLab.

### Avoid Duplicating Generation Logic Across Runtimes

GitDiagram duplicates graph schemas, compilation, validation, OpenAI calls, and stream orchestration in TypeScript and Python (`src/server/generate/graph.ts`, `backend/app/services/graph_service.py`, `src/app/api/generate/stream/route.ts`, `backend/app/routers/generate.py`). That creates drift risk. Parity's codebase map already defines FastAPI as backend domain extension boundary and OpenAPI-generated frontend client as contract (`.planning/codebase/ARCHITECTURE.md:101`, `.planning/codebase/ARCHITECTURE.md:108`, `.planning/codebase/ARCHITECTURE.md:154`, `.planning/codebase/ARCHITECTURE.md:200`). Keep diagram generation in backend services and expose typed API/stream contracts to the frontend.

### Avoid Object-Only Diagram Storage

GitDiagram stores successful diagrams as R2 JSON artifacts (`src/server/storage/diagram-state.ts:123`). Parity needs relational querying and joins between diagrams, memories, scans, repositories, source artifacts, and users. Store Mermaid as a derived artifact, while graph nodes and edges live in PostgreSQL.

### Avoid Unsourced "External Service" Nodes

GitDiagram supports pathless nodes, which is reasonable for external systems. Parity should require either an `external_service` entity, a source artifact reference, or explicit low-confidence status. Since the PRD requires every diagram node to reference a real file, directory, or external service (`docs/PRD-PARITY-EXPLORE-1.md:204`), pathless nodes should not be treated as freeform guesses.

### Avoid Exposing Raw Graph Internals as Main Loading UX

GitDiagram's loading screen shows raw graph JSON and Mermaid while running (`src/components/loading.tsx:172`, `src/components/loading.tsx:184`, `src/components/loading.tsx:221`). That is useful for debugging, but Parity's target users need trust and progress, not raw implementation artifacts. Put raw graph/attempt details behind a debug drawer or audit tab; show human-readable agent progress by default.

### Avoid Browser Local Storage for Authorization as Product Pattern

GitDiagram stores user-provided OpenAI keys and GitHub PATs in browser local storage (`src/hooks/diagram/useDiagramStream.ts:8`, `src/hooks/diagram/useDiagramStream.ts:152`, `src/hooks/useDiagram.ts:168`, `src/hooks/useDiagram.ts:225`). For Parity, authorization must be explicit, source-scoped, revocable, and provider-abstracted (`.planning/PROJECT.md:26`, `.planning/PROJECT.md:27`, `.planning/PROJECT.md:77`). Use OAuth/GitHub App/GitLab OAuth server-side token storage, not ad hoc local storage PAT handling.

## Concrete Parity-Explore Feature Implications

### Backend

- Add backend domain modules under the existing FastAPI extension boundary: `backend/app/api/v1/diagrams.py`, `backend/app/services/diagram_generation.py`, `backend/app/services/diagram_validation.py`, `backend/app/services/diagram_compilers.py`, `backend/app/services/repository_structure.py`, and persistence models under `backend/app/db/models` following the mapped feature addition flow (`.planning/codebase/ARCHITECTURE.md:108`, `.planning/codebase/ARCHITECTURE.md:161`).
- Define a versioned `DiagramGraph` Pydantic schema that is richer than GitDiagram's schema and can serialize to OpenAPI for the frontend.
- Add scan-stage event types that include diagram-specific statuses: `diagram_brief_started`, `diagram_graph_attempted`, `diagram_graph_validated`, `diagram_mermaid_compiled`, `diagram_render_ready`, `diagram_failed`.
- Implement a backend validation service with explicit categories: schema, structure, provenance, confidence, view budget, Mermaid syntax.
- Implement deterministic Mermaid compilers for each view type. Do not let LLM output raw Mermaid.
- Persist every attempt and failure stage to PostgreSQL. GitDiagram's terminal audit pattern is useful, but Parity should keep full audit history, not only a slim latest summary.
- Build provider-neutral source links. GitDiagram hardcodes GitHub blob/tree URLs (`src/server/generate/graph.ts:253`). Parity needs a `VcsProviderAdapter.build_source_url(source_ref)` method for GitHub/GitLab.
- Treat Mermaid validation as a bounded, observable backend dependency. Use timeouts, concurrency limits, failure classification, and test fixtures. GitDiagram's FastAPI semaphore and timeout are a good starting idea (`backend/app/services/mermaid_service.py:8`, `backend/app/services/mermaid_service.py:9`, `backend/app/services/mermaid_service.py:24`).

### Frontend

- Build diagram UI around the existing React/Vite scaffold, not GitDiagram's Next app. The current Parity stack is React 19, Vite 8, React Router, Tailwind v4, Radix/shadcn, TanStack Query, and generated OpenAPI client (`.planning/codebase/STACK.md:45`, `.planning/codebase/STACK.md:46`, `.planning/codebase/STACK.md:47`, `.planning/codebase/STACK.md:48`, `.planning/codebase/STACK.md:49`, `.planning/codebase/STACK.md:50`).
- Adapt the Mermaid renderer interaction details: ELK layout, fit-to-container, zoom/pan controls, touch pinch, render-error reporting. Rework styling to match Parity's design system rather than GitDiagram's neo/purple visual language.
- Add a view selector for `System Context`, `Modules`, `Data Flow`, `Deployment`, and `Memory Overlay`.
- On node click, open a details sidebar with source refs, owner, confidence, attached memories, incoming/outgoing edges, and "open in VCS" action.
- On edge click, open relationship evidence: static dependency evidence, PR/issue rationale, and attached decisions/risks.
- Show memory badges on nodes and edges as required by the PRD (`docs/PRD-PARITY-EXPLORE-1.md:213`, `docs/PRD-PARITY-EXPLORE-1.md:214`).
- Show diagram generation in the Agent Orchestration View rather than a separate raw loading feed. The Diagram Agent can be one DAG node with sub-events in the sidebar.
- Add export controls for Mermaid and PNG, but make export secondary to interactive exploration. GitDiagram has copy and PNG export (`README.md:19`, `src/hooks/diagram/useDiagramExport.ts:1` through `src/hooks/diagram/useDiagramExport.ts:15`).

### Extraction Agents

- Code Analysis Agent should produce a typed repository structure map before any diagram generation.
- Dependency extractor should identify imports, package boundaries, service boundaries, data stores, external APIs, and runtime entrypoints.
- Memory agents should attach decisions, risks, conventions, and rejected approaches to structural entities.
- Diagram Agent should consume structured artifacts, not raw file tree. Use the GitDiagram two-pass idea, but pass a compact evidence pack:

```text
structure_map + dependency_edges + ownership + selected_memories + source_artifacts
  -> diagram_brief
  -> view_graphs[]
  -> validation feedback loop
  -> Mermaid views
```

- Add a source-link resolver that normalizes VCS provider refs into UI links and stores stable repository-relative paths.
- Add confidence propagation: graph node confidence should derive from source evidence count, extraction confidence, source type strength, and validation status.

### Storage

- Store diagrams in PostgreSQL first. Object storage can hold rendered PNG/SVG snapshots later, but the durable truth should be queryable relational data.
- Suggested schema:

```text
repository_scans
  -> repository_structure_entities
  -> repository_relationships
  -> memories
  -> diagram_generation_runs
  -> diagram_views
  -> diagram_nodes
  -> diagram_edges
  -> diagram_node_sources
  -> diagram_edge_sources
  -> diagram_render_events
```

- Use JSONB for evolving graph payload versions, while keeping query-critical fields normalized: view type, source ref, memory counts, confidence, status, generated_at.
- Store Mermaid compiler version and graph schema version so old diagrams can be recompiled.
- Store failure categories separately from human-readable error text: `input_discovery_failed`, `brief_failed`, `graph_schema_failed`, `provenance_failed`, `mermaid_compile_failed`, `server_validation_failed`, `browser_render_failed`.

### UX

- Make diagram trust visible: badges for confidence, source count, memory count, stale status, and inferred/external nodes.
- Show source-backed explanation before graph if helpful, but avoid raw JSON in default UX.
- Support "why is this node here?" by showing source artifacts and memories in a sidebar.
- Support "show me related memories" directly from node and edge badges.
- Support view regeneration after scan changes, but keep MVP diagrams immutable as planned (`.planning/PROJECT.md:53`, `.planning/PROJECT.md:72`).
- Let users copy Mermaid for external docs, while clearly marking that external edits do not sync back to Parity in MVP.
- Use progress events to build trust. GitDiagram's stream stages show that even simple diagram generation benefits from explicit feedback, while Parity's scans are much longer.

## Suggested Parity Diagram Generation Flow

Pseudocode for the Parity architecture, adapted from GitDiagram but grounded in Parity's product needs:

```text
function generate_diagram_views(scan_id):
  structure = load_repository_structure(scan_id)
  memories = load_active_memories_with_sources(scan_id)
  evidence = build_diagram_evidence_pack(structure, memories)

  brief = llm.generate_diagram_brief(evidence)

  for view_spec in select_view_specs(structure, memories):
    attempts = []
    feedback = null

    for attempt in 1..MAX_ATTEMPTS:
      graph = llm.generate_structured_graph(
        brief=brief,
        evidence=evidence.for_view(view_spec),
        previous_graph=attempts.last,
        validation_feedback=feedback
      )

      validation = validate_graph_against_scan(graph, scan_id, view_spec)
      attempts.append({graph, validation})

      if validation.ok:
        mermaid = compile_mermaid(graph, view_spec)
        syntax = validate_mermaid(mermaid)
        if syntax.ok:
          persist_view(graph, mermaid, attempts)
          break

      feedback = validation.to_model_feedback()

  publish_scan_event("diagram_views_ready")
```

Key differences from GitDiagram:

- the input is a persisted scan, not live GitHub tree and README;
- graph nodes and edges must reference source artifacts or memories;
- multiple views are generated from one evidence pack;
- validation includes provenance and confidence, not just paths and IDs;
- Mermaid is derived output, not the source of truth.

## Open Questions and Risks

### Open Questions

- Which diagram view should be first for MVP: system context or module graph? The PRD mentions multiple views, while roadmap slicing may need a single default first (`.planning/PROJECT.md:36`, `.planning/PROJECT.md:71`).
- How should Parity represent source refs for symbols versus files versus directories across GitHub and GitLab? GitDiagram only needs repo-relative path links.
- Should low-confidence inferred external services be shown by default, hidden, or shown with a warning badge?
- How much diagram evidence should be included in an LLM prompt before token cost and latency become a problem for large repos?
- Should diagram generation run after all memory extraction completes, or should it start after code structure and high-confidence memories are ready?
- Should edge-level memories be first-class MVP, or should MVP attach memories only to nodes and add edge memories later?
- What Mermaid diagram types should be supported beyond `flowchart TD` in MVP? GitDiagram uses one flowchart compiler, but Parity may need different compilers by view.

### Risks

- **False authority risk:** Diagrams can look precise even when generated from weak evidence. Parity must show confidence and provenance because its value proposition depends on trust (`.planning/PROJECT.md:60`, `.planning/PROJECT.md:76`).
- **View explosion risk:** Multiple diagrams can become noisy if not curated. Use a small fixed view set first.
- **LLM schema drift risk:** Even with structured output, model-generated graphs can contain bad refs or over-broad nodes. Keep the validation feedback loop.
- **Mermaid rendering risk:** Server parse success does not guarantee browser render success. Persist browser render failures as GitDiagram does.
- **Runtime complexity risk:** GitDiagram's mixed FastAPI plus Bun validator works, but Parity should make that boundary explicit and observable if adopted.
- **Provider-link risk:** Hardcoded GitHub URLs will block VCS-agnostic support. Use provider adapters from day one.
- **Storage migration risk:** If Mermaid is stored as truth first, adding source-linked nodes and multi-view diagrams later will require a rewrite. Store structured graph now.
- **Security risk:** Mermaid `securityLevel: "loose"` enables click behavior, but Parity should avoid arbitrary model-authored click directives. Compile click behavior deterministically from validated source refs.

## Recommended Roadmap Influence

1. **Diagram data model before renderer.** Create graph/view/source schemas and persistence first, because this controls provenance and multi-view support.
2. **Compiler and validator before LLM graph generation.** Build deterministic graph-to-Mermaid compilers with fixtures, then connect the Diagram Agent.
3. **Single view MVP with multi-view-ready schema.** Ship System Context first, while schema already supports `view_type`.
4. **Node source links before memory badges.** Source-backed nodes are table stakes; memory badges can layer on top once memories are attached to structural entities.
5. **Render UX after validated artifacts.** Adapt pan/zoom and render-error recording once stable Mermaid is available.

## Source Notes

- GitDiagram README documents product intent, stack, storage, and the high-level two-pass generation flow (`README.md:8`, `README.md:21`, `README.md:53`, `README.md:66`).
- GitDiagram code confirms the real implementation: GitHub tree/README ingestion, explanation prompt, structured graph prompt, graph validation, local Mermaid compilation, server-side Mermaid validation, SSE streaming, and artifact persistence.
- Local Parity context confirms that the current repository is a scaffold, not an implemented product, and that future work should use the existing React/Vite, FastAPI, generated OpenAPI, PostgreSQL, and provider-abstraction boundaries (`.planning/codebase/ARCHITECTURE.md:33`, `.planning/codebase/ARCHITECTURE.md:63`, `.planning/codebase/ARCHITECTURE.md:101`, `.planning/codebase/ARCHITECTURE.md:154`, `.planning/codebase/STACK.md:45`, `.planning/codebase/STACK.md:51`).
