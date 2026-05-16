# PRD: Parity-Explore 1.5

## 1. Product Summary

Parity-Explore 1.5 extends the Explore MVP with seven capabilities that make the knowledge base more accessible, more current, deeper, and cross-repo aware.

**MCP Server** exposes the knowledge base to IDEs, AI coding agents, and other MCP-compatible clients so extracted memories can be consumed where developers actually work.

**Conversational Chat** lets users ask natural language questions about their codebase knowledge instead of relying solely on filters and search.

**Workflow Extraction** identifies cross-cutting code flows (request chains, event pipelines, CI/CD paths) and presents them as interactive step-by-step visualizations with source references.

**Deep Pipeline Scanning** extends extraction into CI/CD log content, surfacing deployment friction, flaky test patterns, and build bottlenecks that pipeline metadata alone cannot capture.

**Drift Detection & Targeted Sync** uses lightweight webhooks to detect when a repository has changed since its last scan, surfaces staleness in the dashboard, and lets users trigger a targeted (not full) rescan to update only the affected memories.

**Organization Knowledge** introduces cross-repository memory aggregation, allowing teams to promote repository-level memories to organization-level and manage shared patterns, constraints, and lessons across codebases.

**Activity Timeline** provides a chronological audit log of all extraction, curation, and modification events across repositories.

This release assumes the Parity-Explore MVP is live: repositories are connected, memories are extracted and curated, architecture diagrams are generated, and PostgreSQL with pgvector is the data layer.

## 2. Feature 1: MCP Server

### 2.1 Purpose

The MCP Server makes Parity-Explore's knowledge base consumable by external tools. IDEs like VS Code or Cursor, AI coding agents, and any MCP-compatible client can query memories, retrieve diagrams, and search decisions without opening the Parity-Explore dashboard.

This is the bridge between "knowledge exists in Parity" and "knowledge appears where developers work."

### 2.2 MCP Resources

Resources are read-only, URI-addressable knowledge items:

- `repo-memory://{repo}/memories` - All active memories for a repository
- `repo-memory://{repo}/memory/{id}` - A specific memory record with full provenance
- `repo-memory://{repo}/decisions` - Decision-type memories for a repository
- `repo-memory://{repo}/diagram` - The current Mermaid.js architecture diagram
- `repo-memory://{repo}/diagram/{view}` - A specific diagram view (system-context, module-level)
- `repo-memory://{repo}/workflows` - Extracted workflows with steps (Phase 1.5 addition)
- `org-memory://{org}/memories` - Organization-level memories

### 2.3 MCP Tools

Tools are callable actions:

- `search_memories` - Full-text and semantic search across memories, with filters for type, repo, scope, confidence
- `get_relevant_context` - Given a file path or module name, return all memories scoped to that area
- `get_decisions_for_module` - Return decision and rejected-approach memories for a specific module
- `get_workflow_steps` - Return the step-by-step flow for a named workflow
- `ask_knowledge_base` - Natural language question routed through the chat interface (Section 3)

### 2.4 MCP Prompts

Pre-built prompt templates for common developer queries:

- `/review-against-memory` - "Before I change this module, what decisions and patterns should I know about?"
- `/explain-decision` - "Why was this approach chosen? What alternatives were rejected?"
- `/check-anti-patterns` - "Does my planned approach conflict with any known anti-patterns?"
- `/onboard-to-module` - "Give me a summary of everything important about this module"

### 2.5 Authentication

MCP clients authenticate via API tokens scoped to specific repositories or organizations. A user generates tokens from the Parity-Explore dashboard, with configurable read-only access per repository.

## 3. Feature 2: Conversational Chat Interface

### 3.1 Purpose

The chat interface lets users ask natural language questions about their knowledge base instead of constructing filter queries. It leverages the pgvector embeddings stored alongside every memory in PostgreSQL to perform semantic retrieval, then uses an LLM to synthesize coherent answers grounded in extracted memories.

### 3.2 How It Works

1. The user types a question in the chat panel (e.g., "Why did we move away from REST for inter-service communication?")
2. The question is embedded using the same model that generated memory embeddings
3. pgvector performs a similarity search to retrieve the most relevant memories
4. The retrieved memories (with their summaries, rationale, and source artifacts) are passed to an LLM as grounding context
5. The LLM generates a coherent answer, citing specific memories and their source artifacts
6. The answer includes clickable references back to the originating PRs, issues, commits, or docs

### 3.3 Key Design Principles

- **Grounded, not hallucinated**: Every claim in a chat response must be traceable to a specific memory record. If the knowledge base doesn't contain the answer, the chat should say so rather than fabricate.
- **Citation-first**: Responses always include references to the specific memories and source artifacts used. The user can click through to verify.
- **Scoped by default**: Chat queries are scoped to the currently selected repository or organization. Users can explicitly broaden or narrow scope.
- **Conversational context**: The chat supports multi-turn conversations, maintaining context across follow-up questions within a session.

### 3.4 Dashboard Integration

The chat interface appears as a persistent panel (collapsible sidebar or bottom drawer) accessible from any dashboard tab. Users can ask questions while browsing memories, viewing diagrams, or exploring the decision timeline, and the chat answers draw from the same underlying knowledge base.

## 4. Feature 3: Workflow Extraction & Flow View

### 4.1 Purpose

While the MVP's architecture diagrams show *structure* (what exists and how it connects), workflows show *behavior* (what happens when a user signs up, when a payment is processed, when a CI pipeline runs). For developers joining a project or planning changes, understanding behavior flows is often more valuable than static structure.

### 4.2 How It Works

A **Workflow Extraction Agent** identifies cross-cutting flows by combining two analysis approaches:

**Static analysis**: Traces call chains from entry points (API route handlers, event listeners, CLI commands, scheduled jobs) through the codebase. Follows imports, function calls, and data flow to build ordered step sequences.

**Semantic analysis**: Uses LLM-based analysis of PR descriptions, issue context, commit messages, and documentation to identify named workflows that span multiple modules. PRs often describe behavior in terms of user journeys ("when a user clicks checkout, the system does X, then Y, then Z"), and this context enriches the static call chain with human-readable intent.

The two approaches are merged: static analysis provides the accurate file/function references, while semantic analysis provides the naming, descriptions, and intent.

### 4.3 Workflow Record

Each extracted workflow includes:

- **Name**: A human-readable label (e.g., "User Authentication Flow", "Payment Processing Pipeline")
- **Trigger**: What initiates the flow (API endpoint, event, cron job, user action)
- **Steps**: An ordered list of steps, each with:
  - The file and function/method involved
  - A description of what happens at this step
  - Clickable links to the source code on the VCS platform
  - Any memories (decisions, patterns, bugs) associated with this step
- **Source artifacts**: The PRs, issues, and docs that informed the workflow extraction
- **Confidence**: How complete and accurate the workflow extraction is believed to be

### 4.4 Flow View Tab

A new dashboard tab, **Flow View**, presents workflows as interactive step-by-step visualizations:

- A dropdown or sidebar lists all extracted workflows for the selected repository
- Selecting a workflow renders its steps as a vertical or horizontal sequence diagram
- Each step shows the file/function, a short description, and any associated memory badges
- Clicking a step links to the source file on the VCS platform
- Clicking a memory badge navigates to that memory in the Memory Browser

### 4.5 Relationship to Architecture Diagrams

Architecture diagrams and workflow flows complement each other. The architecture diagram shows "what exists," while workflows show "what happens." A future enhancement could overlay selected workflows onto the architecture diagram, highlighting which components participate in each flow.

## 5. Feature 4: Deep Pipeline Scanning

### 5.1 Purpose

The MVP extracts pipeline metadata (pass/fail status, duration, trigger info). Phase 1.5 extends this to parse actual CI/CD log content, extracting knowledge that only exists inside build and deployment output.

### 5.2 What Gets Extracted

- **Flaky test patterns**: Tests that fail intermittently, with the specific error messages and frequency
- **Build bottlenecks**: Steps that consistently consume disproportionate build time
- **Deployment friction**: Recurring deployment failures, rollback patterns, and environment-specific issues
- **Dependency warnings**: Deprecation notices, security advisories, and version conflicts surfaced in build output
- **Infrastructure patterns**: Recurring timeouts, connection issues, or resource constraints visible in logs

### 5.3 Implementation Approach

Pipeline logs can be voluminous and noisy. The Pipeline Analysis Agent processes them in two stages:

1. **Filtering**: A lightweight, rules-based first pass strips boilerplate output (dependency installation, standard build steps) and identifies log segments that contain actionable signal (errors, warnings, timing anomalies, repeated patterns).
2. **Extraction**: The filtered segments are processed by the LLM-based agent to produce structured memory records with type, summary, rationale, and source references.

This two-stage approach keeps LLM costs proportional to signal rather than total log volume.

### 5.4 Cost Control

Pipeline log volume can be orders of magnitude larger than PR/issue content. To manage compute costs:

- Users configure which pipelines to scan (not all pipelines may be worth deep analysis)
- Only logs from the scan depth window (default: last 3 months) are processed
- The filtering stage runs on simple compute (regex, heuristics), not LLM inference
- Extracted pipeline memories follow the same active-by-default curation model

## 6. Feature 5: Drift Detection & Targeted Sync

### 6.1 Purpose

The MVP supports manual incremental scanning. Phase 1.5 introduces a smarter approach: the system automatically detects when a scanned repository has changed, surfaces that drift in the dashboard, and lets users trigger a targeted resync that only updates affected memories, without a full rebuild and without constant AI compute.

### 6.2 How Drift Detection Works

Drift detection is deliberately cheap, no AI involved:

1. **Webhook registration**: When a repository is connected, Parity-Explore registers VCS webhooks for: push events, PR/MR open/merge/close, issue open/close, pipeline completion, and release publication.
2. **Change accumulation**: Each webhook event is logged as a lightweight change record: what type of event, which branch, which files were touched, which modules were affected. No extraction or analysis happens at this point.
3. **Drift scoring**: The dashboard computes a per-repository drift score based on the accumulated changes since the last scan. The score considers: number of new commits, PRs merged, issues closed, files modified, and how many of those changes touch modules with existing memories.

### 6.3 Dashboard Presentation

The Repository Overview tab displays drift status for each connected repository:

- **Up to date**: No significant changes since last scan. Green indicator.
- **Minor drift**: Some changes detected, but unlikely to affect existing memories significantly. Yellow indicator with a change summary (e.g., "12 commits, 3 PRs merged since last scan").
- **Significant drift**: Substantial changes that likely affect existing memories. Orange/red indicator with a breakdown of affected modules and the types of changes.

Each drift indicator is accompanied by a **"Sync"** button.

### 6.4 Targeted Sync

When the user clicks "Sync," the system does not re-scan the entire repository. Instead:

1. It identifies which modules and source types have changed based on the accumulated webhook events
2. It runs the extraction pipeline only against the new or modified artifacts (new PRs, new commits in affected files, newly closed issues)
3. Existing memories that may be affected by the changes are flagged for review. The system can propose updates to existing memories based on new evidence (e.g., a decision memory might need updating if a PR reversed that decision).
4. New candidate memories are extracted and added as active-by-default, just like the initial scan

This keeps AI compute costs proportional to the delta, not the full repository. A repository with 2 new PRs since last scan only processes those 2 PRs, not the entire history.

### 6.5 Staleness Tracking

Beyond drift from new changes, the system also tracks memory staleness:

- Memories reference specific source artifacts. If those artifacts have been significantly modified (e.g., the file a pattern references has been rewritten), the memory is marked as potentially stale.
- The Memory Browser and Decision Timeline show staleness indicators alongside confidence scores, so users can spot memories that may no longer be accurate.
- Stale memories are not automatically removed or demoted. The user decides whether to keep, edit, or dismiss them.

## 7. Feature 6: Organization Knowledge

### 7.1 Purpose

The MVP focuses on single-repo memory extraction. Phase 1.5 introduces cross-repository knowledge aggregation, enabling teams to identify patterns that repeat across services, promote best practices to organization-level, and maintain shared constraints.

### 7.2 How It Works

- **Memory promotion**: Any repository-level memory can be promoted to organization-level via a "promote" action on the memory card. Promoted memories carry governance metadata: who promoted it, when, and which repos it applies to.
- **Cross-repo detection**: When the system identifies similar memories across multiple connected repositories (e.g., the same anti-pattern flagged in three services), it suggests candidates for promotion.
- **Organization Knowledge tab**: A new dashboard tab displays org-level memories, visualizes which patterns and constraints span multiple repos, and supports manual creation of org-level memories.
- **Scope management**: Org-level memories can be scoped to specific repos, teams, or applied organization-wide.

### 7.3 Governance

Organization memories carry stronger weight than repo-level memories since they influence decisions across the entire organization. They require explicit promotion (not auto-created) and include an audit trail of who created or modified them.

## 8. Feature 7: Activity Timeline

### 8.1 Purpose

The Activity Timeline provides a chronological audit log of all extraction, curation, and modification events. It answers: when did scans run, what was extracted, who reviewed or modified what, and how have memories evolved over time.

### 8.2 Scope

- Extraction events: scan initiated, agents started/completed, memories created
- Curation events: memory dismissed, edited, flagged, promoted to org-level
- Sync events: drift detected, targeted sync triggered, memories updated
- System events: diagram regenerated, incremental scan completed

The Activity Timeline is accessible as a dashboard tab and can be filtered by repository, event type, user, and date range.

## 9. Updated Dashboard Tabs

Phase 1.5 adds to the MVP's four-tab dashboard:

- **Flow View** (new): Workflow selection and step-by-step visualization with source tracing
- **Organization Knowledge** (new): Cross-repo memory aggregation with promote, govern, and scope workflows
- **Activity Timeline** (new): Chronological audit log of extraction, curation, sync, and system events
- **Chat** (new): Persistent collapsible panel for natural language Q&A, accessible from any tab
- **Repository Overview** (updated): Now shows drift status per repository with sync buttons
- **Memory Browser** (updated): Now shows staleness indicators on memory cards; pipeline-sourced memories appear alongside other types; promote action available on cards

The MVP's four tabs (Overview, Architecture Diagram, Memory Browser, Decision Timeline) remain unchanged.

## 8. Updated Multi-Agent Architecture

Phase 1.5 adds three agents:

- **Workflow Extraction Agent**: Combines static call-chain analysis with LLM-based semantic analysis of PR descriptions and docs to identify and structure cross-cutting code flows.
- **Pipeline Log Agent**: Two-stage processor: rules-based filtering of raw log content, followed by LLM extraction of actionable memories from the filtered signal.
- **Chat Agent**: Handles natural language queries by performing pgvector similarity search, retrieving grounding memories, and generating cited answers via LLM inference.

The Extraction Orchestrator is extended to coordinate the Workflow Extraction Agent and Pipeline Log Agent alongside the existing MVP agents during scans. The Chat Agent operates independently, responding to user queries on demand.

## 9. Scope

### Included

- MCP server with resources, tools, and prompts for IDE/agent consumption of memories, diagrams, and workflows
- API token-based authentication for MCP clients
- Conversational chat interface with pgvector semantic retrieval and LLM-generated, citation-grounded answers
- Chat panel integrated into the dashboard as a persistent collapsible sidebar
- Workflow Extraction Agent combining static analysis and LLM semantic analysis
- Flow View dashboard tab with interactive step-by-step workflow visualization
- Deep pipeline log scanning with two-stage filter-then-extract approach
- VCS webhook-based drift detection with change accumulation (no AI compute)
- Per-repository drift indicators in the dashboard with sync buttons
- Targeted sync that processes only the delta, not the full repository
- Memory staleness tracking with visual indicators in the browser and timeline
- Organization Knowledge: cross-repo memory aggregation, promotion workflows, governance, and scope management
- Organization Knowledge dashboard tab with cross-repo pattern visualization
- Memory promote action on cards for elevating repo memories to org-level
- Activity Timeline dashboard tab for chronological audit logging of all system and user events

### Excluded

- Workflow overlay on architecture diagrams (future enhancement)
- Automatic drift sync without user trigger (users control when AI compute runs)
- MCP write operations (memories are read-only via MCP in 1.5)
- Real-time collaborative chat (single-user sessions only)
- FalkorDB or graph database layer (evaluated but not required for 1.5 feature set)
- Relationship Web visualization (deferred)
- Additional VCS providers beyond GitLab and GitHub
- Enterprise RBAC and SSO

## 10. Acceptance Criteria

| Area                 | Criteria                                                                                           |
| -------------------- | -------------------------------------------------------------------------------------------------- |
| MCP Server           | MCP clients can authenticate, list resources, call tools, and retrieve memories/diagrams/workflows |
| MCP Search           | `search_memories` and `get_relevant_context` return accurate results matching dashboard search      |
| Chat Interface       | User can ask a natural language question and receive a cited answer grounded in extracted memories  |
| Chat Citations       | Every claim in a chat response links to a specific memory record and its source artifacts           |
| Workflow Extraction  | System identifies at least the primary workflows in a scanned repo with ordered steps and file refs |
| Flow View            | User can select a workflow and see an interactive step-by-step visualization with source links      |
| Pipeline Scanning    | System extracts actionable memories from CI/CD logs (flaky tests, build issues, deploy friction)   |
| Pipeline Cost        | Log filtering runs without LLM inference; only filtered segments consume AI compute                |
| Drift Detection      | Dashboard shows accurate drift status for each repo based on webhook events since last scan         |
| Targeted Sync        | Sync processes only changed artifacts; unchanged memories are not re-extracted                      |
| Staleness            | Memories referencing modified source artifacts display a staleness indicator                        |
| Org Knowledge        | User can promote repo memories to org-level and view cross-repo knowledge in a dedicated tab       |
| Org Governance       | Org-level memories carry promotion audit trail and can be scoped to specific repos or teams         |
| Activity Timeline    | Dashboard tab shows chronological log of scans, extractions, curations, and syncs                   |

## 11. Key Risks

| Risk                                                         | Mitigation                                                                                     |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| Chat hallucination: answers not grounded in actual memories   | Strict retrieval-then-generate pipeline; refuse to answer if no relevant memories are found     |
| Workflow extraction inaccuracy: false or incomplete flows     | Confidence scoring per workflow; static analysis provides ground truth, LLM adds context        |
| Pipeline log volume: costs spiral on repos with heavy CI      | Two-stage filtering; user-configurable pipeline selection; scan depth limits                    |
| Webhook reliability: missed events cause drift undercount     | Periodic lightweight polling as a fallback; reconcile webhook gaps on sync trigger              |
| MCP security: unauthorized access to sensitive memories       | Scoped API tokens; read-only access; token revocation from dashboard                           |
| Targeted sync misses cascading changes                        | When in doubt, widen the sync scope; flag potentially affected memories for user review         |
| Cross-repo memory conflicts                                   | Org memories require explicit promotion with governance; conflicts surfaced for user resolution |
