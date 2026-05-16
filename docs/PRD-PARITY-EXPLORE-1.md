# PRD: Parity-Explore

## 1. Product Summary

Parity-Explore is a codebase intelligence platform that turns authorized repositories into structured, searchable knowledge bases. It scans code, pull/merge requests, reviews, issues, commits, pipelines, wikis, and documentation to extract actionable memories: decisions made, patterns adopted, mistakes learned from, and conventions established.

During scanning, users watch the multi-agent extraction pipeline work in real time through a live orchestration view. Once complete, the extracted knowledge is surfaced through a multi-tab dashboard with interactive architecture diagrams, decision timelines, and searchable memory cards. Every memory is source-backed, confidence-scored, and active by default.

Parity-Explore is VCS-agnostic. It works with GitLab, GitHub, and other version control platforms through a provider-abstracted integration layer.

## 2. One-Line Pitch

Parity-Explore converts codebases into living, curated knowledge bases so teams stop repeating old mistakes and losing institutional memory.

## 3. Problem Statement

Engineering teams accumulate significant institutional knowledge over time: why certain architectures were chosen, which approaches failed, what reviewers consistently flag, how past bugs were root-caused. This knowledge lives scattered across PR comments, commit messages, closed issues, wiki pages, and pipeline logs, and it's effectively invisible to anyone who wasn't there when it happened.

The consequences are predictable:

- **Repeated mistakes**: Teams re-introduce patterns that were previously tried and rejected, since there's no system surfacing that history during planning.
- **Lost decisions**: Architectural choices made in MR discussions are forgotten within weeks. New engineers (and AI tools) have no way to discover them.
- **Invisible conventions**: Coding standards, review expectations, and deployment practices exist as tribal knowledge rather than searchable records.
- **Onboarding friction**: New team members spend weeks piecing together "how things work here" from stale docs and hallway conversations.
- **AI context gaps**: Code generation tools operate without awareness of prior decisions, leading to suggestions that violate established patterns.
- **Cross-repo blindness**: Lessons learned in one repository rarely transfer to related projects, even within the same organization.

Parity-Explore exists to solve this by making repository history a first-class, queryable, curated knowledge asset.

## 4. Target Users

- **Engineering leads** who need visibility into how decisions were made and which patterns are established across their teams' repositories.
- **Developers** joining existing projects who need to understand prior decisions, risky areas, and team conventions quickly.
- **Platform/DevEx teams** responsible for standardizing practices and reducing repeated mistakes across multiple repositories.
- **Technical founders** running lean teams where institutional knowledge walks out the door when people leave.
- **Enterprise engineering orgs** that need to preserve and reuse organizational engineering memory at scale.

## 5. Product Goals

- **Extract structured knowledge** from authorized codebases automatically, covering decisions, patterns, anti-patterns, bugs, review feedback, and conventions.
- **Make knowledge browsable and searchable** through a focused dashboard with filtering, grouping, and full-text search.
- **Enable human curation** so users can dismiss, edit, and flag extracted memories to keep the knowledge base accurate.
- **Maintain source provenance** so every memory traces back to the specific PR, commit, issue, or discussion it was extracted from.
- **Surface relevant context proactively** when users are exploring areas of the codebase that have associated memories.

## 6. Non-Goals

- **Guided SDLC workflows**: Structured idea-to-implementation planning is the scope of Parity Phase 2, not Explore.
- **Code generation**: Parity-Explore extracts and organizes knowledge; it does not write or modify code.
- **Issue creation or project management**: No ticket generation, sprint planning, or issue tracker integration for write operations.
- **MCP server exposure**: Programmatic API access for IDEs and AI clients is planned for Phase 1.5 as an extension of Explore.
- **Organization-level memory**: Cross-repo knowledge aggregation, promotion workflows, and governance are deferred to Phase 1.5.
- **Silent or unauthorized scanning**: Repositories must be explicitly authorized by the user before any extraction begins.
- **Replacing documentation tools**: Explore complements existing docs by extracting implicit knowledge that never gets written down.

## 7. Core Concepts

### 7.1 Repository Memory

Repository Memory is knowledge extracted from a single authorized codebase. It captures what the team learned, decided, and established within that repository's history.

A repository memory record includes:

- **Summary**: What was learned or decided
- **Rationale**: Why it matters or why the decision was made
- **Type**: The category of knowledge (decision, pattern, anti-pattern, bug lesson, etc.)
- **Scope**: Which modules, domains, or areas it applies to
- **Source artifacts**: The specific PRs, commits, issues, or docs it was extracted from
- **Confidence score**: How strongly the extraction system believes this memory is accurate
- **Status**: Whether the memory is pending review, active, disputed, or archived
- **Ownership**: Which team or individuals are associated with this knowledge
- **Trigger conditions**: When this memory should be surfaced (e.g., "when someone modifies the auth caching layer")

### 7.2 Organization Memory (Phase 1.5)

Organization Memory aggregates knowledge that applies across multiple repositories. When patterns, constraints, or lessons repeat across repos, they can be promoted to org-level memories. This capability is deferred to Phase 1.5 to keep the MVP focused on proving single-repo extraction quality first.

### 7.3 Memory Types

| Type                    | What it captures                                                    |
| ----------------------- | ------------------------------------------------------------------- |
| Decision                | An accepted product or technical choice, with rationale             |
| Rejected Approach       | An option that was considered, tried, or proposed and rejected      |
| Pattern                 | A preferred implementation approach the team has standardized on    |
| Anti-Pattern            | An approach the team has explicitly decided to avoid                |
| Bug Lesson              | A root cause analysis and resolution from a past incident           |
| Review Rule             | Recurring feedback from senior reviewers that should be reused      |
| Architecture Constraint | A technical rule that future work must respect                      |
| Pipeline Lesson         | A CI/CD issue, its cause, and the known resolution                  |
| Ownership Note          | Team or individual responsibility for a module, domain, or decision |
| Convention              | A coding standard, naming pattern, or workflow practice             |
| Risk                    | A known failure mode, fragile area, or ongoing concern              |

## 8. Knowledge Extraction

### 8.1 Scan Sources

Parity-Explore scans only explicitly authorized sources. The extraction pipeline is provider-agnostic, supporting GitLab, GitHub, and extensible to other VCS platforms.

| Source              | Knowledge extracted                                                       |
| ------------------- | ------------------------------------------------------------------------- |
| Code structure      | Modules, dependencies, ownership patterns, risky/complex areas            |
| Pull/Merge requests | Decisions, rejected approaches, reviewer feedback, implementation history |
| Review comments     | Senior feedback, recurring quality rules, architectural preferences       |
| Issues              | Requirements context, bug reports, acceptance criteria, user pain points  |
| Commits             | Change history, refactoring patterns, fix patterns, migration approaches  |
| Pipelines           | Recurring failures, flaky tests, deployment friction points               |
| Wikis & docs        | Architecture notes, runbooks, conventions, onboarding context             |
| Release notes       | Shipped behavior, breaking changes, migrations, known limitations         |

### 8.2 Extraction Pipeline

The extraction pipeline operates in stages:

1. **Authorization**: User grants access to a specific repository and selects which source types to scan.
2. **Ingestion**: Raw data is pulled from the VCS provider through the abstraction layer.
3. **Analysis**: Multi-agent analysis extracts candidate memories from the ingested data, identifying decisions, patterns, mistakes, and conventions.
4. **Structuring**: Each candidate memory is structured into a typed record with summary, rationale, source references, scope, and confidence score.
5. **Deduplication**: Overlapping or redundant memories are merged, with source artifacts combined.
6. **Diagram generation**: An architecture diagram is automatically generated from the extracted code structure and relationships using Mermaid.js.
7. **Presentation**: Memories and diagrams are surfaced in the dashboard immediately.

### 8.3 Confidence and Provenance

Every extracted memory carries a confidence score (0.0 to 1.0) reflecting how strongly the system believes the extraction is accurate. Memories also carry full source provenance, linking back to the exact artifacts they were derived from.

Confidence is influenced by: the explicitness of the source material (a clear ADR scores higher than an ambiguous commit message), corroboration across multiple sources, recency, and whether the memory has been confirmed by a human reviewer.

Memories below a configurable confidence threshold are flagged for mandatory human review before becoming active.

### 8.4 Extraction Quality Principle

The product's credibility depends on precision, not breadth. A smaller set of high-confidence memories is more valuable than hundreds of weak ones.

For a memory to reach **High** confidence, it must have at least one of:

- Explicit decision language in a PR description or ADR
- Repeated reviewer feedback across multiple reviews
- Linked issue or PR rationale with clear before/after context
- Matching evidence across code structure and documentation
- Corroboration from multiple independent artifacts

Memories inferred from weaker signals (ambiguous commit messages, single occurrences, implied conventions) are still extracted but are assigned **Low** confidence and visually distinguished in the dashboard. This ensures the knowledge base fills itself broadly while clearly communicating which memories are well-evidenced and which are best-effort inferences.

### 8.4 Live Agent Orchestration View

When a user triggers a scan, the **Agent Orchestration View** is the default experience. Instead of a passive loading screen, users see the extraction pipeline working in real time.

The view renders a directed acyclic graph (DAG) of active agents on a canvas. The Extraction Orchestrator sits at the top, with edges fanning out to each specialist agent it spawns (Code Analysis, PR/MR Analysis, Review Comment, Issue Analysis, and many more, etc.). Each agent appears as a node with its name and a live status indicator: queued, running, completed, or errored. Animated edges show data flowing between agents as the pipeline progresses.

Aggregate counters run along the top or bottom of the canvas, showing real-time totals: memories extracted, decisions found, patterns identified, entities scanned.

Clicking any agent node opens a **detail sidebar** on the right side showing:

- **Inputs**: What data was fed to this agent (e.g., "142 PRs from the last 12 months")
- **Progress**: Real-time streaming of what the agent is currently processing (e.g., "Analyzing PR #347: Refactor auth middleware")
- **Outputs**: Candidate memories as they are extracted, appearing incrementally
- **Entities scanned**: List of files, directories, issues, PRs, or other entities this agent is responsible for

The orchestration view serves dual purposes: it eliminates the anxiety of "is it stuck?" and it builds user trust by making the extraction process transparent. Users can see exactly what each agent is doing, what it found, and how the overall pipeline is progressing.

The backend streams agent lifecycle events (started, progress, memory_extracted, completed, error) via WebSocket or Server-Sent Events. The frontend renders the DAG and updates it in real time as events arrive.

## 9. Memory Curation

Extracted memories are **active by default**. Users should not need to approve each memory before it becomes useful. Instead, the system trusts its extraction pipeline and surfaces memories immediately. When something is wrong, users can correct or remove it with minimal friction.

This "active-by-default" model keeps the experience lightweight. The goal is a knowledge base that fills itself while the user only steps in to prune.

### 9.1 Memory Statuses

- **Active**: The default state. Newly extracted memories are immediately visible and searchable. No user action required.
- **Edited**: A user has refined the summary, rationale, scope, or trigger conditions to improve accuracy.
- **Flagged**: A user has marked the memory as potentially inaccurate or outdated. Remains visible but visually distinguished for team discussion.
- **Removed**: A user has dismissed the memory as incorrect or irrelevant. Archived (not deleted) and hidden from default views, but accessible for audit purposes.

### 9.2 Inline Correction UX

Curation should feel effortless, not like a review queue. Every memory card in the dashboard should expose lightweight inline actions:

- A **dismiss** action (single click) to remove an inaccurate memory, with an optional reason
- An **edit** action to refine the summary, rationale, scope, or trigger conditions in-place
- A **flag** action to mark something as questionable without removing it
- A **merge** action when two memories overlap

These actions should be accessible directly on each memory card without navigating to a separate page or modal. The interaction pattern should feel closer to dismissing a notification than submitting a review form.

### 9.3 Bulk Cleanup

For repositories with extensive history, the initial scan may produce hundreds of memories. The dashboard supports bulk operations: select multiple memories by type, scope, or confidence range, then remove, flag, or re-scope them in one action.

## 10. Auto-Generated Architecture Diagrams

Parity-Explore automatically generates interactive architecture diagrams for every scanned repository. This feature is inspired by GitDiagram and uses **Mermaid.js** as the rendering framework.

### 10.1 How It Works

As part of the extraction pipeline, the Diagram Agent synthesizes extracted intelligence (code structure, module boundaries, dependencies, key services) into a Mermaid.js diagram definition. Since Parity-Explore has access to PRs, decisions, review history, and issue context (not just the file tree), the generated diagrams are richer and more accurate than file-tree-only tools.

The generation pipeline:

1. The Code Analysis Agent produces a structural map of the repository: modules, services, data stores, external integrations, and their relationships.
2. The Diagram Agent converts this structural map into a Mermaid.js diagram, choosing the most appropriate diagram type (flowchart, component diagram, or system context) based on the repository's complexity.
3. The diagram is validated against the actual repository structure: every node must reference a real file, directory, or external service.
4. Invalid references are corrected through a feedback loop before the diagram is finalized.

### 10.2 Interactivity

The generated diagram is fully interactive. Every node that corresponds to a repository entity is clickable:

- Clicking a **module or file node** opens the corresponding file on the VCS platform (GitHub/GitLab) in a new tab
- Clicking a **service or component node** links to the relevant directory or entry point
- Nodes with associated memories display a badge indicating how many decisions, patterns, or risks are attached. Clicking the badge navigates to those memories in the Memory Browser.
- Clicking edges between components can surface memories about the relationship (e.g., a decision about how Service A communicates with Service B)

Users can also copy the raw Mermaid.js source for embedding in READMEs, wikis, or documentation platforms where Mermaid renders natively (GitHub, GitLab, Notion).

### 10.3 Regeneration

Diagrams are regenerated automatically during incremental scans when the repository structure changes meaningfully. Users can also trigger manual regeneration at any time.

## 11. Dashboard

The Parity-Explore dashboard is a multi-tab interface for browsing, searching, and managing extracted knowledge.

### 11.1 Tabs

**Repository Overview**: Landing view showing connected repositories, scan status, memory counts by type, and last scan timestamps. Users can initiate new scans, configure scan depth, and manage VCS provider connections from here. When a scan is running, this view transitions to the Agent Orchestration View (Section 8.5).

**Architecture Diagram**: The auto-generated interactive Mermaid.js diagram for the selected repository. Clickable nodes link directly to source files, directories, and VCS artifacts. Memories associated with each component are accessible via badge indicators on nodes.

**Memory Browser**: The primary exploration interface. Displays memories in a filterable, searchable card view with inline curation actions (dismiss, edit, flag). Supports filtering by: memory type, status (active/flagged/removed), confidence range, scope/module, source type (PR, commit, issue, etc.), date range, and repository. Full-text search across summaries, rationales, and source content.

**Decision Timeline**: A per-repository vertical timeline that maps decisions, patterns, and key learnings chronologically. Each entry shows the decision summary, rationale, source artifacts, and the date it was captured. This view gives users a narrative understanding of how a codebase evolved: what was decided, when, and why. The timeline component is designed for dedicated visual treatment and serves as the primary way to trace a repository's decision history.

### 11.2 Search and Discovery

The dashboard provides multiple discovery paths:

- **Full-text search** across all memory content, with filters for type, status, repo, and scope
- **Module-scoped browsing** to see all knowledge associated with a specific code area
- **"What do we know about X?"** natural language queries that surface relevant memories
- **Related memories** shown alongside any selected memory, based on scope and source overlap
- **Recently surfaced** memories that were triggered by recent repository activity

## 12. User Journeys

### 12.1 First Repository Scan

A user connects their VCS account, selects a repository, and chooses which source types to scan. The Agent Orchestration View activates immediately, showing the Extraction Orchestrator fanning out to specialist agents in real time. The user watches as the Code Analysis Agent maps the repository structure, the PR/MR Agent extracts decisions from merge request discussions, and the Review Comment Agent identifies recurring reviewer feedback. Clicking any agent node reveals what it's processing and the memories it's finding.

Once the scan completes, the dashboard populates with active memories, an auto-generated architecture diagram, and the decision timeline. The user explores the interactive diagram to understand the high-level structure, clicks through to source files, and browses the Memory Browser. If anything looks off, they dismiss or edit it inline.

### 12.2 Ongoing Knowledge Maintenance

After the initial scan, Parity-Explore runs incremental scans as new PRs merge, issues close, and pipelines run. New memories appear automatically in the knowledge base. Users periodically browse and clean up anything inaccurate, keeping the knowledge base current without a dedicated review step.

### 12.3 Onboarding a New Team Member

A new developer joins a project and opens the Parity-Explore dashboard. They browse the Repository Overview to understand the codebase structure, then explore memories by module to learn why things are built the way they are. They read decision records, see which approaches were tried and rejected, and understand the team's conventions without needing to dig through months of PR history.

### 12.4 Pre-Planning Context Gathering

Before starting work on a new feature, a developer opens the architecture diagram to understand which components are involved, then searches Parity-Explore for memories related to the modules they'll be modifying. They discover a prior decision about API design in that area, a bug lesson about a race condition in the data layer, and a reviewer's note about test coverage expectations. This context shapes their approach before they write a single line of code.

## 13. Human Control Model

Parity-Explore keeps humans in control of what gets scanned and what becomes trusted knowledge.

| Action                                   | Requires human action?   |
| ---------------------------------------- | ------------------------ |
| Connect a VCS account                    | Yes                      |
| Authorize a repository for scanning      | Yes                      |
| Select source types to scan              | Yes                      |
| Initiate a scan                          | Yes                      |
| Extracted memories become active         | No (automatic)           |
| Remove or flag inaccurate memories       | Yes (inline action)      |
| Edit memory content                      | Yes (inline action)      |
| Delete or archive memories               | Yes                      |

## 14. Multi-Agent Architecture

Parity-Explore uses specialized agents coordinated by an Extraction Orchestrator. Each agent's activity is visible in real time through the Agent Orchestration View during scanning.

- **Extraction Orchestrator**: Manages the scan pipeline, coordinates specialist agents, handles deduplication, and routes candidate memories to the dashboard. Publishes lifecycle events for the orchestration view.
- **Code Analysis Agent**: Analyzes code structure, module boundaries, dependencies, complexity hotspots, and ownership patterns.
- **PR/MR Analysis Agent**: Extracts decisions, rejected approaches, and implementation rationale from pull/merge request descriptions and discussions.
- **Review Comment Agent**: Identifies recurring reviewer feedback, quality rules, and architectural preferences from code review threads.
- **Issue Analysis Agent**: Extracts requirements context, bug patterns, and user pain points from issue trackers.
- **Commit Pattern Agent**: Analyzes commit history for refactoring trends, fix patterns, and change frequency hotspots.
- **Pipeline Analysis Agent**: Identifies recurring CI/CD failures, flaky tests, and deployment friction from pipeline logs.
- **Documentation Agent**: Extracts architecture decisions, conventions, and onboarding context from wikis, READMEs, and docs.
- **Diagram Agent**: Synthesizes code structure and extracted relationships into a validated Mermaid.js architecture diagram with interactive, source-linked nodes.
- **Memory Structuring Agent**: Converts raw agent outputs into typed, structured memory records with confidence scores and source provenance.
- **Deduplication Agent**: Identifies overlapping or redundant memories and merges them while preserving all source references.

## 15. VCS Provider Abstraction

Parity-Explore communicates with version control platforms through a provider abstraction layer. Each provider adapter implements a common interface for: authentication (OAuth), repository listing, code browsing, PR/MR retrieval, review comment access, issue retrieval, commit history, pipeline/CI data, and wiki/documentation access.

The initial release targets GitLab and GitHub. The abstraction layer is designed so adding new providers (Bitbucket, Azure DevOps, etc.) requires implementing the adapter interface without changing the extraction pipeline.

## 16. Storage Architecture

Parity-Explore uses **PostgreSQL** as its primary data store.

Memory records are stored in PostgreSQL using JSONB columns for the flexible, schema-evolving parts of each record (scope tags, trigger conditions, source artifact references) while keeping core fields (id, type, status, confidence, repository, timestamps) as typed relational columns. This gives the benefits of structured querying for common access patterns (filter by type, status, confidence range) while retaining schema flexibility for the parts of memory records that may evolve.

Key technical choices:

- **Full-text search**: PostgreSQL's pg_trgm extension provides trigram-based fuzzy text search across memory summaries and rationales, covering the dashboard's search needs without requiring a separate search engine.
- **Semantic search**: The pgvector extension stores vector embeddings of memory records, enabling similarity-based retrieval and laying the groundwork for a future conversational chat interface where users can ask natural language questions about their codebase knowledge (e.g., "What do we know about authentication in this repo?").
- **Relational integrity**: Foreign keys between memories, repositories, organizations, and users ensure data consistency. Junction tables handle many-to-many relationships (e.g., a memory scoped to multiple modules).
- **JSONB indexing**: GIN indexes on JSONB columns enable fast filtering on scope tags, source artifacts, and trigger conditions.
- **Diagram storage**: Generated Mermaid.js diagram definitions are stored alongside repository metadata, with versioning to track diagram evolution across scans.
- **Audit trail**: Removed and edited memories retain their history through a separate audit table, supporting the "archived but not deleted" curation model.

PostgreSQL was chosen over document databases (MongoDB) because JSONB provides equivalent schema flexibility without sacrificing ACID transactions or relational querying. The pgvector extension keeps vector search co-located with the rest of the data, avoiding the operational overhead of a separate vector database. Graph databases (Neo4j, FalkorDB) may be introduced as a read-optimized index in a later phase if complex relationship traversal becomes critical.

## 17. MVP Scope

### Included

- VCS provider integration (GitLab and GitHub) with OAuth-based authorization
- Repository scanning across code, PRs/MRs, review comments, issues, commits, and docs
- Multi-agent extraction pipeline producing typed, source-backed memory records
- Live Agent Orchestration View as the default scan experience with real-time agent DAG, clickable agent nodes, and detail sidebar
- Auto-generated interactive architecture diagrams using Mermaid.js with clickable nodes linking to VCS source files, directories, and artifacts
- Confidence scoring with extraction quality gating (High/Medium/Low with evidence requirements)
- Multi-tab dashboard: Repository Overview, Architecture Diagram, Memory Browser, Decision Timeline
- Full-text search with filtering by type, status, confidence, scope, and repository
- Active-by-default memories with inline dismiss, edit, flag, and merge actions
- Bulk cleanup operations for initial large-scale scans
- Per-repository Decision Timeline with vertical chronological view of decisions and rationale
- Incremental scanning for ongoing knowledge maintenance
- PostgreSQL storage with JSONB for flexible memory records, pg_trgm for full-text search, and pgvector for semantic embeddings

### Excluded

- MCP server for programmatic access (deferred to Phase 1.5)
- Organization-level memory aggregation and cross-repo governance (deferred to Phase 1.5)
- Activity Timeline for audit logging (deferred to Phase 1.5)
- Guided SDLC workflows, issue creation, or implementation planning (Phase 2)
- Code generation or modification
- CI/CD repair automation
- Slack/Teams notifications
- Enterprise RBAC and SSO
- Advanced analytics and reporting
- Pipeline log scanning (limited to metadata in MVP; deep log parsing deferred to Phase 1.5)
- Graph database layer for complex relationship traversal (future consideration)

## 18. MVP Acceptance Criteria

| Area                 | Criteria                                                                                    |
| -------------------- | ------------------------------------------------------------------------------------------- |
| VCS Integration      | User can connect GitLab or GitHub via OAuth and authorize specific repositories              |
| Scanning             | System can scan code, PRs/MRs, reviews, issues, commits, and docs from an authorized repo   |
| Orchestration View   | Scan triggers a real-time agent DAG; clicking an agent node shows its inputs, progress, and outputs |
| Extraction           | System produces typed memory records with summaries, rationale, and source provenance        |
| Extraction Quality   | High-confidence memories require explicit evidence or corroboration; weak-signal memories are labeled Low |
| Architecture Diagram | System auto-generates a Mermaid.js diagram with clickable nodes linking to VCS source files  |
| Confidence           | Each memory displays a visual confidence indicator (Low/Medium/High) with color coding       |
| Dashboard            | All four tabs are functional: Overview, Architecture Diagram, Browser, Decision Timeline     |
| Search               | User can search memories by text and filter by type, status, confidence, scope, and repo     |
| Active-by-Default    | Extracted memories are immediately active and browsable without user approval                 |
| Inline Curation      | User can dismiss, edit, and flag memories directly from any card in the dashboard             |
| Decision Timeline    | Per-repository vertical timeline displays decisions chronologically with context and rationale |
| Incremental Scan     | System can detect and process new PRs, issues, and commits since the last scan               |
| Provenance           | Every memory links back to its source artifacts with clickable references                    |
| Storage              | All data persists in PostgreSQL with JSONB; full-text search via pg_trgm; vector embeddings via pgvector |

## 19. Success Metrics

**Adoption**: Number of repositories connected, scans completed, and active users browsing the dashboard.

**Extraction quality**: Precision of extracted memories, measured by the removal rate (lower is better: fewer removals means the pipeline is producing accurate knowledge).

**Correction rate**: How often users edit or flag memories, indicating areas where the extraction pipeline could be improved.

**Knowledge reuse**: How often users search for and view memories, particularly before starting new work (measured via pre-planning context queries).

**Onboarding impact**: Time-to-productivity for new team members on projects with Parity-Explore knowledge bases versus without.

## 20. Key Risks

| Risk                                                | Mitigation                                                                                        |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Extraction noise: too many low-quality memories      | Confidence scoring, deduplication pipeline, and easy inline dismiss for cleanup                   |
| Removal friction: users ignore inaccurate memories   | Lightweight single-click dismiss with optional reason; no multi-step review process               |
| Stale knowledge: memories become outdated            | Incremental scanning, staleness detection, and "last seen" tracking for memory freshness          |
| Privacy and access control concerns                  | Explicit authorization per repository, no silent scanning, visible scan scope                     |
| VCS API rate limits during large scans               | Backoff strategies, incremental scanning, and scan scheduling                                     |
| Over-reliance on automated extraction                | Human curation as a core workflow, not an optional add-on                                         |
| Low-confidence noise: too many weak-signal memories  | Extraction quality gating with evidence requirements; visual Low/Medium/High distinction          |
| Diagram accuracy: generated diagrams misrepresent structure | Validation against actual file tree, feedback-loop correction, manual regeneration option        |
| WebSocket reliability during long scans              | Graceful reconnection with state recovery; fallback to polling if WebSocket drops                |

## 21. Open Questions and their answers

- What is the minimum useful scan depth for a compelling first-run experience? (e.g., last 6 months of PRs vs. full history) - Default to scanning the last 3 months. Group the UI by Agent Type rather than individual tasks. Show one node for "PR Analysis Agent" with a sub-counter (Processing 45/500...), rather than 500 individual PR nodes. Stream the logs in the side-panel.
- How should confidence scores be displayed to users: as numeric values, visual indicators, or hidden unless the memory is flagged? - Visual Indicators (e.g., Low, Medium, High with Color Coding)
- What level of detail should Decision Timeline entries show by default vs. on expand? - Default to showing the memory title and a short summary (1-2 lines) with an expand option to view the full memory.
- How should Parity-Explore handle repositories with minimal PR/review culture where most knowledge lives in commits and code comments? - Default to extracting knowledge from commits and code comments, with the option to scan PRs and reviews if available.
- What Mermaid diagram type (flowchart, C4-style, component) should be the default for different repository sizes and architectures? - Generate multiple distinct diagrams rather than one massive one. (1) System Context (High level), (2) Module A Flow (Zoomed in), (3) Module B Flow (Zoomed in). Let the user select which view they want from a dropdown, rather than trying to render an infinite-zoom canvas in Mermaid.
- Should the architecture diagram support user annotations or manual node additions, or remain purely auto-generated? - For the MVP, diagrams must be strictly immutable/auto-generated. If a user wants to edit it, give them an "Export to Mermaid" button so they can paste it into Notion/Miro. Do not try to build a two-way sync diagramming tool

## 22. Strategic Positioning

Parity-Explore is not a code search tool, a documentation platform, or a static analysis engine.

It is a **codebase intelligence platform** that converts repository history into structured, curated, actionable knowledge. While code search tools help you find what exists, Parity-Explore helps you understand *why things are the way they are, what was tried before, and what the team has learned*.

This knowledge layer becomes the foundation for Parity's broader vision: a future guided SDLC product (Phase 2) will consume Explore's knowledge base to ground new feature planning and architecture decisions in real organizational history, rather than starting from a blank slate every time.
