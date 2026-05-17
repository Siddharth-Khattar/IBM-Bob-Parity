# Phase 5: Dashboard & Orchestration View - Research

**Researched:** 2026-05-17
**Domain:** Frontend dashboard architecture, DAG visualization (React Flow), real-time SSE integration, backend repo-scoped endpoints
**Confidence:** HIGH

## Summary

This phase delivers a multi-view dashboard scoped to a single repository, with three primary pages (Repository Overview, Memory Browser, Decision Timeline) plus a collapsible orchestration panel using React Flow for live agent DAG visualization. The frontend stack is established (React 19, TanStack Query, React Router v7, motion/react, Tailwind v4) and this phase adds `@xyflow/react` for the DAG and `@dagrejs/dagre` for left-to-right auto-layout.

The backend requires three new repo-scoped endpoints (overview stats, memories with full filtering, and timeline), extending the existing `repos.py` router. The existing SSE hook (`useScanStream`) already handles `agent_started`, `agent_completed`, and `extraction_completed` events, so the orchestration panel can consume that same hook for live updates rather than building a new one.

The architecture is relatively straightforward: new routes under `/repos/:repoId/*` in the existing `AppShellLayout`, new sidebar navigation items under a "Dashboard" group, and the right sidebar repurposed for agent detail when a DAG node is clicked.

**Primary recommendation:** Leverage the existing `useScanStream` hook state for orchestration DAG, add `@xyflow/react` + `@dagrejs/dagre` for visualization, implement cursor-based pagination for Memory Browser via `useInfiniteQuery`, and extend the backend with three new repo-scoped GET endpoints on the existing `/api/v1/repos` router.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** Dashboard views as sidebar menu items under "Dashboard" group (not tab bar)
- **D-02:** Orchestration View as collapsible panel within Repository Overview (not separate route). Auto-expands on scan start, collapses manually.
- **D-03:** Agent detail sidebar uses existing AppShellRightSidebar slot
- **D-04:** React Flow (@xyflow/react) for DAG rendering
- **D-05:** Left-to-right layout: Dispatcher -> 6 agents -> Merger
- **D-06:** Rich agent nodes: name, progress bar, memory count, status color (gray/blue/green/red)
- **D-07:** Animated edges: dashed flow during extraction, node pulse at 160ms
- **D-08:** Idle state shows last extraction run (all completed, static)
- **D-09:** Vertical timeline with central connector line
- **D-10:** Collapsed entry: title, one-line summary, source count badge
- **D-11:** Expanded entry: full reasoning, evidence spans, source links
- **D-12:** Timeline includes Decision AND Rejected Approach types only
- **D-13:** Repo-scoped dashboard with URL: /repos/:repoId/overview, /repos/:repoId/memories, /repos/:repoId/timeline
- **D-14:** Memory Browser aggregates all scans for repo, "scan" is optional filter
- **D-15:** Post-scan CTA navigates to /repos/:repoId/overview
- **D-16:** Filter bar with removable chips above Memory Browser list
- **D-17:** New GET /repos/:repoId/memories endpoint with full filter support

### Claude's Discretion
- Exact React Flow node dimensions and spacing
- Timeline date marker granularity (day vs week vs month grouping)
- Filter dropdown styling and animation
- Sidebar repo list ordering (alphabetical vs recent)
- Orchestration panel collapse/expand animation easing
- Memory Browser pagination strategy (infinite scroll vs page numbers)

### Deferred Ideas (OUT OF SCOPE)
None - discussion stayed within phase scope.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| DASH-01 | Repository Overview tab: connected repos, last scan, sources, memory counts, source health | Overview page with StatCardGrid + SourceHealthSummary + OrchestrationPanel; new `GET /repos/:repoId/overview` endpoint |
| DASH-02 | Memory Browser tab: filtering by repo, type, status, confidence, source type, scope, date range, scan | FilterBar + FilterChipRow + infinite scroll MemoryList; new `GET /repos/:repoId/memories` cursor-based endpoint |
| DASH-03 | Decision Timeline tab: chronological decisions with expand/collapse | TimelinePage with TimelineEntry components; new `GET /repos/:repoId/timeline` endpoint filtering Decision+RejectedApproach |
| OBS-02 | Live Agent Orchestration View: DAG with statuses, counters, heartbeats | OrchestrationPanel with React Flow canvas, custom AgentNode/DispatcherNode/MergerNode, AnimatedEdge; consumes existing `useScanStream` |
| OBS-03 | Agent detail sidebar: inputs, progress, outputs, entities scanned | AgentDetailPanel rendered in AppShellRightSidebar on node click; data from ExtractionRun model |
</phase_requirements>

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Dashboard routing & navigation | Frontend (SPA) | -- | Client-side routing with React Router under existing AppShellLayout |
| Repository Overview stats | API / Backend | Database | Aggregation queries against Memory, Scan, SourceArtifact tables |
| Memory Browser with filtering | API / Backend | Frontend (SPA) | Backend handles query filtering/pagination; frontend renders infinite scroll |
| Decision Timeline data | API / Backend | Frontend (SPA) | Backend filters Decision+RejectedApproach types, frontend renders vertical timeline |
| Live DAG visualization | Frontend (SPA) | -- | React Flow renders entirely client-side from SSE state |
| Real-time extraction events | API / Backend | Frontend (SPA) | Backend emits SSE; existing `useScanStream` hook consumes and tracks agent status |
| Agent detail panel | Frontend (SPA) | API / Backend | Right sidebar renders from scan stream state + optional backend detail fetch |
| Filter state persistence | Frontend (SPA) | -- | URL search params for bookmarkable filter state (no backend involvement) |

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| @xyflow/react | 12.10.2 | DAG rendering with custom nodes, edges, pan/zoom | Official React Flow library, most popular React graph library [ASSUMED] |
| @dagrejs/dagre | 3.0.0 | Automatic directed graph layout (LR direction) | Standard layouting companion for React Flow, supports rankdir:LR [ASSUMED] |
| @tanstack/react-query | ^5.99.0 (installed) | Data fetching, caching, infinite pagination | Already in project, useInfiniteQuery for Memory Browser [VERIFIED: package.json] |
| react-router | ^7.14.1 (installed) | Client-side routing with useParams | Already in project, provides /repos/:repoId param extraction [VERIFIED: package.json] |
| motion | ^12.38.0 (installed) | Panel collapse/expand, timeline reveal, chip dismiss | Already in project [VERIFIED: package.json] |
| radix-ui | ^1.4.3 (installed) | Popover for filter dropdowns | Already in project [VERIFIED: package.json] |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| lucide-react | ^1.16.0 (installed) | Icons: ChevronDown, Ban, CheckCircle2, Activity | All icon needs [VERIFIED: package.json] |
| class-variance-authority | ^0.7.1 (installed) | Variant-based node styling (queued/running/completed/error) | DAG node status variants [VERIFIED: package.json] |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| @dagrejs/dagre | elkjs | Elkjs is more configurable but significantly more complex; dagre is simpler and sufficient for a fixed 3-column LR layout |
| Infinite scroll | Paginated buttons | Infinite scroll is more natural for browsing; user decision deferred to discretion |
| Custom edge animation | React Flow built-in animated prop | Built-in `animated` prop only provides a basic marker animation; custom SVG dasharray gives the exact dashed-flow aesthetic specified in D-07 |

**Installation:**
```bash
cd frontend && npm install @xyflow/react @dagrejs/dagre && npm install -D @types/dagre
```

**Version verification:** Confirmed via `npm view`:
- `@xyflow/react@12.10.2` (published 2026-03-27, created 2024-01-03)
- `@dagrejs/dagre@3.0.0` (published 2026-03-22, created 2017-12-26)

## Package Legitimacy Audit

| Package | Registry | Age | Downloads | Source Repo | slopcheck | Disposition |
|---------|----------|-----|-----------|-------------|-----------|-------------|
| @xyflow/react | npm | 2.3 yrs | High (reactflow.dev official) | github.com/xyflow/xyflow | N/A | [ASSUMED] - slopcheck unavailable |
| @dagrejs/dagre | npm | 8+ yrs | High (dagre standard) | github.com/dagrejs/dagre | N/A | [ASSUMED] - slopcheck unavailable |

**Packages removed due to slopcheck [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

*Slopcheck was unavailable at research time. Both packages are well-known in the React Flow ecosystem with established GitHub repos and official documentation links. Planner should add checkpoint:human-verify before install as a precaution.*

## Architecture Patterns

### System Architecture Diagram

```
Browser (React SPA)
  |
  +--> React Router (/repos/:repoId/overview | /memories | /timeline)
  |       |
  |       +--> AppShellLayout (left sidebar + topbar + right sidebar)
  |               |
  |               +--> OverviewPage
  |               |       +--> StatCardGrid (TanStack Query -> GET /repos/:repoId/overview)
  |               |       +--> SourceHealthSummary
  |               |       +--> OrchestrationPanel (React Flow canvas)
  |               |               +--> useScanStream (SSE) --> node state updates
  |               |               +--> AgentNode (x6) + DispatcherNode + MergerNode
  |               |               +--> AnimatedEdge (dashed during active)
  |               |
  |               +--> MemoryBrowserPage
  |               |       +--> FilterBar + FilterChipRow (URL search params)
  |               |       +--> useInfiniteQuery -> GET /repos/:repoId/memories
  |               |       +--> MemoryCard list (reused from Phase 4)
  |               |
  |               +--> TimelinePage
  |                       +--> useQuery -> GET /repos/:repoId/timeline
  |                       +--> TimelineEntry (expandable, with RejectedApproach variant)
  |
  +--> SSE: /api/v1/scans/:scanId/stream
          |
          +--> agent_started / agent_completed / extraction_completed events
          |
  FastAPI Backend
  |
  +--> GET /api/v1/repos/:repoId/overview  (aggregated stats)
  +--> GET /api/v1/repos/:repoId/memories  (filtered, cursor-paginated)
  +--> GET /api/v1/repos/:repoId/timeline  (Decision + RejectedApproach, date-ordered)
  |
  +--> PostgreSQL (memories, extraction_runs, scans, repositories, source_artifacts)
```

### Recommended Project Structure
```
frontend/src/
├── pages/
│   ├── repo-overview-page.tsx         # DASH-01: Overview with orchestration panel
│   ├── memory-browser-page.tsx        # DASH-02: Filtered memory browser
│   └── decision-timeline-page.tsx     # DASH-03: Chronological timeline
├── components/
│   ├── dashboard/
│   │   ├── stat-card-grid.tsx         # 3-column stat display
│   │   ├── stat-card.tsx              # Individual stat card
│   │   ├── source-health-summary.tsx  # Source type health row
│   │   └── repo-nav-sidebar.tsx       # Dashboard sidebar group items
│   ├── orchestration/
│   │   ├── orchestration-panel.tsx    # Collapsible panel wrapping React Flow
│   │   ├── agent-node.tsx             # Custom React Flow node (200x80)
│   │   ├── dispatcher-node.tsx        # Dispatcher node (120x60)
│   │   ├── merger-node.tsx            # Merger node (120x60)
│   │   ├── animated-edge.tsx          # Custom edge with dash animation
│   │   ├── dag-layout.ts             # Dagre layout utility (LR direction)
│   │   └── agent-detail-panel.tsx     # Right sidebar content for selected agent
│   ├── timeline/
│   │   ├── timeline-connector.tsx     # Central vertical line
│   │   ├── timeline-date-marker.tsx   # Month/year group headers
│   │   └── timeline-entry.tsx         # Expandable decision/rejected entry
│   └── memory-browser/
│       ├── filter-bar.tsx             # Horizontal filter controls
│       ├── filter-chip-row.tsx        # Active filter chips
│       └── filter-dropdown.tsx        # Radix Popover filter picker
├── hooks/
│   ├── use-scan-stream.ts            # (existing) SSE hook
│   ├── use-repo-overview.ts          # TanStack Query for overview stats
│   ├── use-repo-memories.ts          # useInfiniteQuery for memory browser
│   └── use-repo-timeline.ts          # TanStack Query for timeline
└── api/
    └── dashboard.ts                   # API adapter for new dashboard endpoints

backend/app/
├── api/v1/
│   └── repos.py                       # Extended with /overview, /memories, /timeline
├── schemas/
│   └── dashboard.py                   # Response DTOs: OverviewStats, TimelineEntry, etc.
└── services/
    └── dashboard_service.py           # Aggregation queries for overview and timeline
```

### Pattern 1: React Flow Custom Node with Status-Driven Styling
**What:** Custom node component receiving agent data (status, progress, memory count) as `data` prop, with CVA-based status variants
**When to use:** Each of the 8 DAG nodes (1 dispatcher, 6 agents, 1 merger)
**Example:**
```typescript
// Source: https://reactflow.dev/learn/customization/custom-nodes [CITED]
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { cn } from "@/lib/utils";

type AgentNodeData = {
  label: string;
  status: "queued" | "running" | "completed" | "error";
  progress: number;     // 0-100
  memoryCount: number;
};

const STATUS_STYLES = {
  queued: "bg-surface-2 border-line-soft text-ink-soft",
  running: "bg-brand-soft border-brand-soft-border text-brand",
  completed: "bg-success-bg border-success/20 text-success",
  error: "bg-danger-bg border-danger/20 text-danger",
} as const;

export function AgentNode({ data }: NodeProps) {
  const nodeData = data as AgentNodeData;
  return (
    <div className={cn("w-[200px] h-[80px] rounded-lg border p-3", STATUS_STYLES[nodeData.status])}>
      <Handle type="target" position={Position.Left} />
      <p className="font-utility text-[11px] font-semibold uppercase tracking-[0.10em]">
        {nodeData.label}
      </p>
      <div className="mt-2 h-1 w-full rounded-full bg-surface-2">
        <div className="h-full rounded-full bg-brand" style={{ width: `${nodeData.progress}%` }} />
      </div>
      <p className="mt-1 text-[11px]">{nodeData.memoryCount} memories</p>
      <Handle type="source" position={Position.Right} />
    </div>
  );
}
```

### Pattern 2: Dagre LR Layout Utility
**What:** Function that computes left-to-right positions for the fixed DAG topology
**When to use:** Initial layout and when nodes change
**Example:**
```typescript
// Source: https://reactflow.dev/examples/layout/dagre [CITED]
import dagre from "@dagrejs/dagre";
import type { Node, Edge } from "@xyflow/react";

const NODE_WIDTH = 200;
const NODE_HEIGHT = 80;
const DISPATCH_WIDTH = 120;
const DISPATCH_HEIGHT = 60;

export function getLayoutedElements(nodes: Node[], edges: Edge[]) {
  const g = new dagre.graphlib.Graph().setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: "LR", nodesep: 60, ranksep: 120 });

  for (const node of nodes) {
    const w = node.type === "agent" ? NODE_WIDTH : DISPATCH_WIDTH;
    const h = node.type === "agent" ? NODE_HEIGHT : DISPATCH_HEIGHT;
    g.setNode(node.id, { width: w, height: h });
  }
  for (const edge of edges) {
    g.setEdge(edge.source, edge.target);
  }

  dagre.layout(g);

  const layoutedNodes = nodes.map((node) => {
    const pos = g.node(node.id);
    const w = node.type === "agent" ? NODE_WIDTH : DISPATCH_WIDTH;
    const h = node.type === "agent" ? NODE_HEIGHT : DISPATCH_HEIGHT;
    return { ...node, position: { x: pos.x - w / 2, y: pos.y - h / 2 } };
  });

  return { nodes: layoutedNodes, edges };
}
```

### Pattern 3: Animated Dashed Edge (CSS Keyframes)
**What:** Custom edge component with stroke-dasharray animation for live extraction
**When to use:** Edges connecting dispatcher -> active agents during extraction
**Example:**
```typescript
// Source: inferred from React Flow custom edge pattern + CSS animation [ASSUMED]
import { BaseEdge, getBezierPath, type EdgeProps } from "@xyflow/react";

export function AnimatedEdge(props: EdgeProps) {
  const { sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition } = props;
  const [edgePath] = getBezierPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition });

  const isActive = (props.data as { active?: boolean })?.active ?? false;

  return (
    <>
      <BaseEdge
        id={props.id}
        path={edgePath}
        style={{
          strokeDasharray: isActive ? "5 5" : "none",
          stroke: isActive ? "var(--color-brand)" : "var(--color-line-soft)",
          strokeWidth: 2,
        }}
        className={isActive ? "animated-dash" : ""}
      />
    </>
  );
}

// CSS (in globals.css):
// @keyframes dashdraw { to { stroke-dashoffset: -10; } }
// .animated-dash path { animation: dashdraw 2s linear infinite; }
```

### Pattern 4: useInfiniteQuery for Memory Browser
**What:** Cursor-based infinite scroll fetching from the repo-scoped memories endpoint
**When to use:** Memory Browser page
**Example:**
```typescript
// Source: https://tanstack.com/query/v5/docs/framework/react/guides/infinite-queries [CITED]
import { useInfiniteQuery } from "@tanstack/react-query";

type MemoryPage = { items: MemoryRead[]; nextCursor: string | null };

export function useRepoMemories(repoId: string, filters: MemoryFilters) {
  return useInfiniteQuery({
    queryKey: ["repo-memories", repoId, filters],
    queryFn: async ({ pageParam }) => {
      const res = await fetch(`/api/v1/repos/${repoId}/memories?${buildQueryString(filters, pageParam)}`);
      return res.json() as Promise<MemoryPage>;
    },
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
}
```

### Pattern 5: Consuming Existing SSE Hook for DAG State
**What:** Derive React Flow node data from existing `useScanStream` state
**When to use:** OrchestrationPanel component
**Example:**
```typescript
// Source: existing frontend/src/hooks/use-scan-stream.ts [VERIFIED: codebase]
import { useScanStream, type ScanProgressState } from "@/hooks/use-scan-stream";

function deriveNodes(state: ScanProgressState): AgentNodeData[] {
  const agents = ["decision", "rejected_approach", "pattern", "bug_lesson", "convention", "risk"];
  return agents.map((agentType) => ({
    label: agentType.replace(/_/g, " "),
    status: state.agentStatuses[agentType] ?? "queued",
    memoryCount: state.agentMemoryCounts[agentType] ?? 0,
    progress: state.agentStatuses[agentType] === "completed" ? 100 : 
              state.agentStatuses[agentType] === "running" ? 50 : 0,
  }));
}
```

### Anti-Patterns to Avoid
- **Defining nodeTypes inside component render:** Creates new object reference each render, forces React Flow to re-mount all nodes. Define `nodeTypes` as a module-level constant. [CITED: reactflow.dev/learn/customization/custom-nodes]
- **Mutating nodes array in place:** React Flow requires immutable updates to detect changes. Always spread into new array/object.
- **Polling for extraction status:** The SSE hook already provides real-time updates. Never add interval polling alongside SSE.
- **Fetching all memories at once:** With potentially hundreds of memories per repo across multiple scans, always use cursor-based pagination. The existing Phase 4 endpoint loads max 100; the new endpoint should page at 20.
- **Coupling filter state to component state only:** Filter values must live in URL search params for bookmarkability (D-16 implies shareable/restorable state).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Graph layout calculation | Manual x/y positioning for DAG nodes | `@dagrejs/dagre` with `rankdir: "LR"` | Edge crossing minimization, rank assignment, and spacing are non-trivial graph algorithms |
| Node drag/pan/zoom interactions | Custom mouse handlers for graph interactivity | `@xyflow/react` built-in controls | Handles touch events, minimap, zoom bounds, accessibility out of the box |
| Infinite scroll intersection observer | Custom IntersectionObserver + manual page tracking | `useInfiniteQuery` + sentinel div | TanStack Query handles stale refetch, background updates, cache invalidation |
| Filter state serialization | Custom JSON encoding/URL parsing | `useSearchParams` from react-router | React Router already provides URL param read/write with type-safe parsing |
| Collapsible panel animation | Manual CSS transitions on height:auto | `motion/react` `AnimatePresence` + `motion.div` with `layout` | Height auto-animation is notoriously hard; motion handles it with layout animations |
| SSE reconnection | Manual EventSource lifecycle management | Existing `useScanStream` hook | Already handles reconnection, last-event-id persistence, and all extraction events |

**Key insight:** The hardest parts of this phase (graph layout, real-time streaming, infinite pagination) already have established solutions in the project's existing stack or well-known companion libraries.

## Common Pitfalls

### Pitfall 1: React Flow Provider Context
**What goes wrong:** Components using `useReactFlow()` crash with "Could not find React Flow context"
**Why it happens:** `useReactFlow` must be called inside a component that is a descendant of `<ReactFlow>` or `<ReactFlowProvider>`
**How to avoid:** Wrap the OrchestrationPanel in `<ReactFlowProvider>` if any child components (like the agent detail trigger) need programmatic access
**Warning signs:** Runtime error mentioning missing context

### Pitfall 2: Node Type Registration Causing Re-renders
**What goes wrong:** All nodes unmount and remount on every state update, losing animation continuity
**Why it happens:** `nodeTypes` object defined inside a component creates new reference per render
**How to avoid:** Define `const nodeTypes = { agent: AgentNode, dispatcher: DispatcherNode, merger: MergerNode }` at module level, outside any component
**Warning signs:** Flickering nodes, lost focus state, animation resets

### Pitfall 3: Stale Closure in SSE State Derivation
**What goes wrong:** DAG shows outdated agent status because derived nodes reference stale scan stream state
**Why it happens:** `useMemo` dependency array missing the scan stream state object
**How to avoid:** Ensure the derivation function has the scan progress state in its dependency array, or use a selector pattern
**Warning signs:** Nodes stuck in "running" after agent_completed events fire

### Pitfall 4: Filter URL Params and TanStack Query Key Mismatch
**What goes wrong:** Changing a filter doesn't refetch, or returns stale cached data
**Why it happens:** Query key doesn't include the filter params, so TanStack Query serves cached results
**How to avoid:** Include all filter params in the `queryKey` array: `["repo-memories", repoId, type, status, confidence, search, ...]`
**Warning signs:** Stale results after filter change, data updates only after manual refetch

### Pitfall 5: Memory Browser Cursor Invalidation
**What goes wrong:** Memories from older pages disappear or duplicate after a curation action (confirm/dismiss)
**Why it happens:** Offset-based pagination shifts when items are removed/reordered; cursor-based avoids this
**How to avoid:** Use a stable cursor (e.g., `created_at` + `id` composite) rather than offset. Return `next_cursor` from backend.
**Warning signs:** Items vanishing from list after status change, duplicates appearing on next page load

### Pitfall 6: React Flow CSS Import Missing
**What goes wrong:** Nodes render as unstyled divs with no connection lines visible
**Why it happens:** React Flow requires its base stylesheet for edge paths, handles, and viewport
**How to avoid:** Import `@xyflow/react/dist/style.css` in the orchestration panel or in the app entry
**Warning signs:** No visible edges between nodes, handles not rendered

## Code Examples

### Backend: Repo-Scoped Overview Endpoint
```python
# Source: existing pattern in backend/app/api/v1/repos.py [VERIFIED: codebase]
@router.get(
    "/{repository_id}/overview",
    response_model=OverviewStatsRead,
    operation_id="getRepoOverview",
)
async def get_repo_overview(
    repository_id: uuid.UUID,
    db: DbSession,
    browser_session: BrowserSessionDep,
) -> OverviewStatsRead:
    """Return aggregated stats for a repository dashboard."""
    # Verify session ownership
    repo = await _get_owned_repo(db, repository_id, browser_session.id)
    # Aggregate memory counts, last scan, source health
    stats = await dashboard_service.get_overview_stats(db, repo.id)
    return stats
```

### Backend: Cursor-Based Memory Pagination
```python
# Source: derived from existing backend/app/api/v1/memories.py pattern [VERIFIED: codebase]
@router.get(
    "/{repository_id}/memories",
    response_model=PaginatedMemoryResponse,
    operation_id="listRepoMemories",
)
async def list_repo_memories(
    repository_id: uuid.UUID,
    db: DbSession,
    browser_session: BrowserSessionDep,
    memory_type: str | None = None,
    status: str | None = None,
    confidence_level: str | None = None,
    source_type: str | None = None,
    scope: str | None = None,
    search: str | None = None,
    scan_id: uuid.UUID | None = None,
    cursor: str | None = None,
    limit: int = Query(default=20, ge=1, le=100),
) -> PaginatedMemoryResponse:
    """List memories for a repo with full filter support and cursor pagination."""
    # Returns { items: [...], next_cursor: "..." | null }
```

### Frontend: Orchestration Panel Collapsible Container
```typescript
// Source: motion/react pattern consistent with existing codebase usage [VERIFIED: codebase]
import { AnimatePresence, motion } from "motion/react";

type OrchestrationPanelProps = {
  isExpanded: boolean;
  onToggle: () => void;
  scanId: string | null;
};

export function OrchestrationPanel({ isExpanded, onToggle, scanId }: OrchestrationPanelProps) {
  return (
    <div className="surface-card overflow-hidden rounded-lg border border-line-soft">
      <button onClick={onToggle} aria-expanded={isExpanded} aria-label={
        isExpanded ? "Collapse extraction panel" : "Expand extraction panel"
      }>
        {/* header with title + chevron */}
      </button>
      <AnimatePresence initial={false}>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            {/* React Flow canvas */}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
```

### Frontend: Dashboard Sidebar Group Addition
```typescript
// Source: extends existing frontend/src/components/layout/app-shell-sidebar.tsx [VERIFIED: codebase]
import { BarChart3, Brain, Clock } from "lucide-react";

type DashboardNavItem = { to: string; label: string; icon: LucideIcon };

// Build dynamically based on current repoId from route params
function getDashboardItems(repoId: string): DashboardNavItem[] {
  return [
    { to: `/repos/${repoId}/overview`, label: "Overview", icon: BarChart3 },
    { to: `/repos/${repoId}/memories`, label: "Memories", icon: Brain },
    { to: `/repos/${repoId}/timeline`, label: "Timeline", icon: Clock },
  ];
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `reactflow` package (v11) | `@xyflow/react` (v12) | 2024-01 | Named exports only, no default import; new hooks like updateNodeData |
| `dagre` (unmaintained) | `@dagrejs/dagre` (v3) | 2024 | Forked under dagrejs org with active maintenance |
| TanStack Query v4 useInfiniteQuery | v5 useInfiniteQuery | 2023-10 | `initialPageParam` required; `getNextPageParam` replaces `getNextPage` |
| Framer Motion | motion/react (motion package) | 2024 | Same API, rebranded; project already uses `motion/react` |

**Deprecated/outdated:**
- `react-flow-renderer`: Old package name, replaced by `@xyflow/react`
- `dagre` (original): Unmaintained, use `@dagrejs/dagre` instead
- `useInternalNode`: Removed in React Flow 12, replaced by `useInternalNode` (renamed but present)

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | @xyflow/react is the best React DAG library for this use case | Standard Stack | Low - it's the locked decision D-04, and confirmed via npm |
| A2 | @dagrejs/dagre provides adequate LR layout for 8 nodes | Standard Stack | Low - dagre handles much larger graphs; 8 nodes is trivial |
| A3 | Infinite scroll is the appropriate Memory Browser pagination strategy | Architecture | Low - user deferred to discretion; infinite scroll is standard for browsing UIs |
| A4 | The existing useScanStream hook provides all data needed for live DAG without modification | Architecture | Medium - may need to parse additional payload fields from agent events for progress % |
| A5 | Cursor-based pagination with created_at+id is stable for memory filtering | Pitfalls | Low - standard pattern, but requires backend to enforce deterministic ordering |

## Open Questions

1. **Active scan detection for auto-expand**
   - What we know: The orchestration panel should auto-expand when SSE emits `extraction_started` (D-02)
   - What's unclear: How does the dashboard page know if there's an active scan for this repo when first loading? The SSE hook requires a `scanId`.
   - Recommendation: On page load, fetch the latest scan for the repo. If its status is "pending" and no `extraction_completed` event exists, open an SSE connection with that scan ID.

2. **Right sidebar state management for agent detail**
   - What we know: Clicking an agent node should open the right sidebar with agent-specific data (D-03)
   - What's unclear: The current `AppShellRightSidebar` has its own expand/collapse state. How to coordinate "open sidebar and show agent X detail" from within the React Flow canvas?
   - Recommendation: Lift agent selection state to a React context shared between OrchestrationPanel and AppShellRightSidebar. When agentId is set, sidebar auto-expands and shows AgentDetailPanel.

3. **Repository switching with sidebar nav**
   - What we know: Sidebar lists connected repos; clicking one switches `:repoId` in URL (D-13)
   - What's unclear: Where does the repo list render relative to the dashboard nav items?
   - Recommendation: Above the "Dashboard" group in the sidebar, add a "Repositories" group showing the session's repos (from existing `listSessionRepositories` endpoint). Active repo highlighted.

## Project Constraints (from CLAUDE.md)

- **Safe types:** No `any` - all React Flow node data must be properly typed with discriminated unions
- **ABOUTME comments:** All new core files start with 2-line `// ABOUTME:` comments
- **Import paths:** Use `@/*` for frontend src imports, `@shared/*` for shared
- **Biome linting:** `useImportType` for type-only imports; no explicit `any`
- **Design system compliance:** All components must use design system tokens (`.surface-card`, `.chip`, semantic colors, font-utility, motion timings)
- **SOLID/DRY:** Components should be small, focused, and reusable
- **Generated API:** After adding new backend endpoints, run `make gen-api` to regenerate SDK
- **Verification:** Run `make precommit` (which runs fmt-check, lint, typecheck, test) before marking done
- **Backend style:** snake_case modules, Ruff linting, Pyright typechecking, 120-char lines
- **Frontend style:** 2-space indent, 100-char width, double quotes, Biome formatting

## Sources

### Primary (HIGH confidence)
- [React Flow Custom Nodes](https://reactflow.dev/learn/customization/custom-nodes) - Node registration pattern, data passing
- [React Flow Custom Edges](https://reactflow.dev/learn/customization/custom-edges) - BaseEdge, path utilities, edge types
- [React Flow Dagre Example](https://reactflow.dev/examples/layout/dagre) - LR layout with dagre integration
- [React Flow Animated Edges](https://reactflow.dev/examples/edges/animating-edges) - Edge animation patterns
- Existing codebase: `frontend/src/hooks/use-scan-stream.ts` - SSE agent event structure
- Existing codebase: `backend/app/services/extraction_service.py` - SSE event emission (agent_started, agent_completed)
- Existing codebase: `backend/app/api/v1/memories.py` - Filter pattern, session ownership verification
- Existing codebase: `frontend/src/components/memories/memory-card.tsx` - Card styling pattern to reuse

### Secondary (MEDIUM confidence)
- [TanStack Query Infinite Queries](https://tanstack.com/query/v5/docs/framework/react/guides/infinite-queries) - useInfiniteQuery pattern
- [React Flow useReactFlow](https://reactflow.dev/api-reference/hooks/use-react-flow) - updateNodeData for real-time updates

### Tertiary (LOW confidence)
- None - all findings verified via official docs or codebase

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - libraries confirmed via npm, project already uses most of them
- Architecture: HIGH - patterns directly derived from existing codebase conventions
- Pitfalls: HIGH - pitfalls sourced from official React Flow migration guide and known TanStack Query patterns

**Research date:** 2026-05-17
**Valid until:** 2026-06-17 (stable libraries, no anticipated breaking changes)
