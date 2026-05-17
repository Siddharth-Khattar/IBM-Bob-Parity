# Phase 6: Architecture Diagrams & Incremental Scanning - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md -- this log preserves the alternatives considered.

**Date:** 2026-05-17
**Phase:** 6-Architecture Diagrams & Incremental Scanning
**Areas discussed:** Diagram views, Graph construction, Stale memory handling, Incremental scan UX

---

## Diagram Views

### Q1: Which architecture views should the MVP diagram tab expose?

| Option | Description | Selected |
|--------|-------------|----------|
| System Context + Module | Two views: a high-level system context diagram and a module dependency map. Covers broad and detailed perspectives. | ✓ |
| Module + Memory Overlay | Two views: module dependency map plus a memory overlay that badges components with attached memory counts/types. | |
| Three views | System Context, Module Dependency, and Memory Overlay. More comprehensive but more work. | |

**User's choice:** System Context + Module
**Notes:** None

### Q2: How should the user switch between views?

| Option | Description | Selected |
|--------|-------------|----------|
| Toggle buttons | A segmented control above the diagram canvas. Compact, instantly scannable. | ✓ |
| Dropdown selector | A select menu labeled 'View:' above the canvas. Scales better for many options. | |
| You decide | Let Claude pick based on design system patterns. | |

**User's choice:** Toggle buttons
**Notes:** None

### Q3: What should diagram nodes represent?

| Option | Description | Selected |
|--------|-------------|----------|
| Directories + externals | Top-level directories/services and subdirectories. Maps to code organization. | |
| Logical components | Logical subsystems and feature modules. More conceptual, requires LLM interpretation. | ✓ |
| You decide | Let Claude determine granularity. | |

**User's choice:** Logical components
**Notes:** None

### Q4: Should memory badges appear on nodes in both views?

| Option | Description | Selected |
|--------|-------------|----------|
| Both views | Memory count badges in System Context and Module Dependency. Knowledge density at every zoom level. | ✓ |
| Module view only | Badges only on Module Dependency nodes. Keeps System Context clean. | |
| You decide | Let Claude determine where badges add most value. | |

**User's choice:** Both views
**Notes:** None

---

## Graph Construction

### Q1: How should the system build the architecture graph?

| Option | Description | Selected |
|--------|-------------|----------|
| Architecture extraction agent | A new specialist LLM agent that extracts components and relationships. Output validated before Mermaid rendering. | ✓ |
| Memory-derived graph | Build graph from existing extracted memories via path/scope aggregation. No new LLM call. | |
| Hybrid approach | Agent extracts structure, memories overlay as badges. Best of both but more complex. | |

**User's choice:** Architecture extraction agent
**Notes:** None

### Q2: What should the architecture agent analyze?

| Option | Description | Selected |
|--------|-------------|----------|
| Code structure artifacts | Actual code files (imports, directory structure, module boundaries). | |
| PR/commit metadata | PR descriptions, commit messages, review discussions for architecture signals. | |
| Both sources | Code structure and conversational signals together. Richer input for accuracy. | ✓ |

**User's choice:** Both sources
**Notes:** None

### Q3: How should the graph be validated?

| Option | Description | Selected |
|--------|-------------|----------|
| File existence checks | Every node maps to real files/directories. Edges reference real import/call paths. Unverified nodes dropped. | ✓ |
| Confidence-gated inclusion | Nodes need minimum confidence threshold. Low-confidence dimmed, not dropped. | |
| You decide | Let Claude determine validation strategy. | |

**User's choice:** File existence checks
**Notes:** None

### Q4: Should the graph persist as a database model?

| Option | Description | Selected |
|--------|-------------|----------|
| Persisted graph model | Store as ArchNode/ArchEdge tables. Enables diffing between scans. Database-first durability. | ✓ |
| On-demand computation | Compute each time user opens diagram tab. No new tables but slower. | |
| You decide | Let Claude choose based on performance and patterns. | |

**User's choice:** Persisted graph model
**Notes:** None

---

## Stale Memory Handling

### Q1: What happens to memories from updated source artifacts?

| Option | Description | Selected |
|--------|-------------|----------|
| Flag as stale | Add stale indicator, memories remain ACTIVE with visual warning. User reviews. | |
| Auto re-extract | Automatically re-run extraction on updated artifact. Old memories superseded. | |
| Flag + offer re-extract | Flag as stale with warning badge, show "Re-extract" action button. User controls timing. | ✓ |

**User's choice:** Flag + offer re-extract
**Notes:** None

### Q2: How should stale memories appear visually?

| Option | Description | Selected |
|--------|-------------|----------|
| Warning badge | Amber/yellow warning icon on memory card. Stale count in diagram badges. Uses `text-warning` tokens. | ✓ |
| Dimmed + strikethrough | Reduced opacity with strikethrough on title. Similar to Rejected Approach rendering. | |
| You decide | Let Claude choose consistent with design system. | |

**User's choice:** Warning badge
**Notes:** None

### Q3: What happens when a source artifact is deleted?

| Option | Description | Selected |
|--------|-------------|----------|
| Flag as orphaned | Mark as "orphaned" (distinct from stale). Knowledge may still be valid. User decides. | ✓ |
| Auto-dismiss | Automatically dismiss memories. Consistent with source health validation gate. | |
| You decide | Let Claude determine based on source health patterns. | |

**User's choice:** Flag as orphaned
**Notes:** None

---

## Incremental Scan UX

### Q1: How should the user trigger an incremental scan?

| Option | Description | Selected |
|--------|-------------|----------|
| Manual 'Rescan' button | Button on Repository Overview page. Shows time since last scan. Simple, predictable. | ✓ |
| Prompt-based nudge | Non-blocking banner after N days. Proactive but not automatic. | |
| Both | Always-visible button plus time-based nudge banner. | |

**User's choice:** Manual 'Rescan' button
**Notes:** None

### Q2: Should incremental scan reuse the same progress view?

| Option | Description | Selected |
|--------|-------------|----------|
| Same orchestration view | Same SSE progress + DAG panel as full scan. Agents show reduced counts. Consistent UX. | ✓ |
| Compact progress bar | Simplified progress indicator without full DAG. Faster visual for small delta scans. | |
| You decide | Let Claude decide based on existing infrastructure. | |

**User's choice:** Same orchestration view
**Notes:** None

### Q3: How should incremental scan results be communicated?

| Option | Description | Selected |
|--------|-------------|----------|
| Delta summary banner | Summary banner on Overview: counts of new, stale, orphaned memories. Clickable links. | ✓ |
| Navigate to changes | Navigate to Memory Browser pre-filtered to new/changed memories. | |
| You decide | Let Claude choose post-scan communication pattern. | |

**User's choice:** Delta summary banner
**Notes:** None

### Q4: Should the Rescan button offer depth options?

| Option | Description | Selected |
|--------|-------------|----------|
| Full incremental always | Always checks all source types for changes. Only fetches deltas. Simple, predictable. | ✓ |
| Source type selection | Let user pick which source types to check. Adds UI complexity. | |
| You decide | Let Claude determine based on existing patterns. | |

**User's choice:** Full incremental always
**Notes:** None

---

## Claude's Discretion

- Mermaid.js client-side rendering approach
- Architecture agent prompt engineering and structured output schema
- Incremental cursor data model specifics
- Mermaid theme and node styling
- Segmented control component implementation
- Delta summary banner layout
- ArchNode/ArchEdge schema details
- Code structure artifact filtering rules

## Deferred Ideas

None -- discussion stayed within phase scope.
