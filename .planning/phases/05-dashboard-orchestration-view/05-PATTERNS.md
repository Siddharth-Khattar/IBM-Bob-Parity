# Phase 5: Dashboard & Orchestration View - Pattern Map

**Mapped:** 2026-05-17
**Files analyzed:** 24 new/modified files
**Analogs found:** 24 / 24

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `frontend/src/pages/repo-overview-page.tsx` | page | request-response | `frontend/src/pages/onboarding-page.tsx` | role-match |
| `frontend/src/pages/memory-browser-page.tsx` | page | request-response | `frontend/src/pages/memories-page.tsx` | exact |
| `frontend/src/pages/decision-timeline-page.tsx` | page | request-response | `frontend/src/pages/memories-page.tsx` | role-match |
| `frontend/src/components/orchestration/orchestration-panel.tsx` | component | streaming | `frontend/src/components/onboarding/extraction-progress.tsx` | role-match |
| `frontend/src/components/orchestration/agent-node.tsx` | component | event-driven | `frontend/src/components/memories/memory-card.tsx` | partial |
| `frontend/src/components/orchestration/dispatcher-node.tsx` | component | event-driven | `frontend/src/components/memories/memory-card.tsx` | partial |
| `frontend/src/components/orchestration/merger-node.tsx` | component | event-driven | `frontend/src/components/memories/memory-card.tsx` | partial |
| `frontend/src/components/orchestration/animated-edge.tsx` | component | event-driven | (no analog - React Flow custom edge) | none |
| `frontend/src/components/orchestration/dag-layout.ts` | utility | transform | (no analog - dagre utility) | none |
| `frontend/src/components/orchestration/agent-detail-panel.tsx` | component | request-response | `frontend/src/components/onboarding/extraction-progress.tsx` | role-match |
| `frontend/src/components/timeline/timeline-entry.tsx` | component | request-response | `frontend/src/components/memories/memory-card.tsx` | role-match |
| `frontend/src/components/timeline/timeline-connector.tsx` | component | static | `frontend/src/components/ui/separator.tsx` | partial |
| `frontend/src/components/timeline/timeline-date-marker.tsx` | component | static | `frontend/src/components/onboarding/depth-preset-chips.tsx` | partial |
| `frontend/src/components/memory-browser/filter-bar.tsx` | component | request-response | `frontend/src/components/memories/memory-list.tsx` | exact |
| `frontend/src/components/memory-browser/filter-chip-row.tsx` | component | request-response | `frontend/src/components/memories/memory-list.tsx` (FilterChip) | exact |
| `frontend/src/components/memory-browser/filter-dropdown.tsx` | component | request-response | `frontend/src/components/memories/search-bar.tsx` | partial |
| `frontend/src/components/dashboard/stat-card-grid.tsx` | component | request-response | `frontend/src/components/onboarding/scan-completion-summary.tsx` | role-match |
| `frontend/src/hooks/use-repo-overview.ts` | hook | request-response | `frontend/src/hooks/use-memory-actions.ts` | exact |
| `frontend/src/hooks/use-repo-memories.ts` | hook | request-response | `frontend/src/hooks/use-memory-actions.ts` | exact |
| `frontend/src/hooks/use-repo-timeline.ts` | hook | request-response | `frontend/src/hooks/use-memory-actions.ts` | exact |
| `frontend/src/api/dashboard.ts` | adapter | request-response | `frontend/src/api/repos.ts` | exact |
| `frontend/src/app/router.tsx` (modified) | route | config | (self) | exact |
| `frontend/src/components/layout/app-shell-sidebar.tsx` (modified) | layout | config | (self) | exact |
| `backend/app/api/v1/repos.py` (extended) | controller | request-response | `backend/app/api/v1/memories.py` | exact |
| `backend/app/schemas/dashboard.py` | model | transform | `backend/app/schemas/memory.py` | exact |
| `backend/app/services/dashboard_service.py` | service | CRUD | `backend/app/services/memory_curation.py` | role-match |

## Pattern Assignments

### `frontend/src/pages/repo-overview-page.tsx` (page, request-response)

**Analog:** `frontend/src/pages/memories-page.tsx` + `frontend/src/pages/onboarding-page.tsx`

**ABOUTME comment pattern** (lines 1-2 of `memories-page.tsx`):
```typescript
// ABOUTME: Page component for the repository overview dashboard with stats and orchestration panel.
// ABOUTME: Extracts repoId from URL params and composes StatCardGrid + OrchestrationPanel.
```

**Imports and page structure pattern** (lines 1-8 of `memories-page.tsx`):
```typescript
import { useSearchParams } from "react-router";
// For this page, use useParams instead:
import { useParams } from "react-router";

import { StatCardGrid } from "@/components/dashboard/stat-card-grid";
import { OrchestrationPanel } from "@/components/orchestration/orchestration-panel";
```

**Page layout pattern** (lines 20-33 of `memories-page.tsx`):
```typescript
return (
  <div className="mx-auto w-full max-w-5xl px-6 py-8">
    <header className="mb-6">
      <h1 className="font-display text-[28px] font-semibold leading-tight text-ink">
        Repository Overview
      </h1>
      <p className="mt-1 text-[14px] text-ink-soft">
        Stats, source health, and extraction progress for this repository.
      </p>
    </header>
    {/* Content sections */}
  </div>
);
```

**Guard for missing param** (lines 9-17 of `memories-page.tsx`):
```typescript
const { repoId } = useParams<{ repoId: string }>();

if (!repoId) {
  return (
    <div className="flex items-center justify-center py-20 text-[14px] text-ink-muted">
      No repository selected. Please select a repository from the sidebar.
    </div>
  );
}
```

---

### `frontend/src/pages/memory-browser-page.tsx` (page, request-response)

**Analog:** `frontend/src/pages/memories-page.tsx`

**Exact page pattern** (entire file, `memories-page.tsx` lines 1-34):
```typescript
// ABOUTME: Page component for the memory browser view, scoped to a single repository.
// ABOUTME: Extracts repoId from route params and renders FilterBar + infinite scroll memory list.

import { useParams } from "react-router";

import { FilterBar } from "@/components/memory-browser/filter-bar";
import { FilterChipRow } from "@/components/memory-browser/filter-chip-row";
// ... memory list component

export function MemoryBrowserPage() {
  const { repoId } = useParams<{ repoId: string }>();
  // ...
}
```

---

### `frontend/src/pages/decision-timeline-page.tsx` (page, request-response)

**Analog:** `frontend/src/pages/memories-page.tsx`

Same page shell pattern as above, with `useParams<{ repoId: string }>()` and a timeline-specific content area.

---

### `frontend/src/components/orchestration/orchestration-panel.tsx` (component, streaming)

**Analog:** `frontend/src/components/onboarding/extraction-progress.tsx`

**Status-driven rendering pattern** (lines 39-76 of `extraction-progress.tsx`):
```typescript
type ExtractionProgressProps = {
  extractionStatus: "running" | "completed" | "failed" | null;
  extractionErrorMessage: string | null;
  agentStatuses: Record<string, AgentStatus>;
  agentMemoryCounts: Record<string, number>;
  totalMemoriesExtracted: number;
};

export function ExtractionProgress({
  extractionStatus,
  // ...
}: ExtractionProgressProps) {
  if (extractionStatus === null) return null;
  // ...
}
```

**Motion reveal pattern** (lines 51-56 of `extraction-progress.tsx`):
```typescript
const REVEAL_EASE = [0.22, 1, 0.36, 1] as const;

<motion.div
  initial={{ opacity: 0, y: 8 }}
  animate={{ opacity: 1, y: 0 }}
  transition={{ duration: 0.28, ease: REVEAL_EASE }}
  className="mt-6 rounded-lg border border-white/10 bg-surface-card p-5"
>
```

**AnimatePresence collapse pattern** (from RESEARCH.md code example):
```typescript
import { AnimatePresence, motion } from "motion/react";

<AnimatePresence initial={false}>
  {isExpanded && (
    <motion.div
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: "auto", opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* React Flow canvas goes here */}
    </motion.div>
  )}
</AnimatePresence>
```

---

### `frontend/src/components/orchestration/agent-node.tsx` (component, event-driven)

**Analog:** `frontend/src/components/memories/memory-card.tsx`

**Status-driven style map pattern** (lines 18-22 of `memory-card.tsx`):
```typescript
const CONFIDENCE_STYLES = {
  high: { bg: "bg-success-bg", border: "border-success/20", text: "text-success" },
  medium: { bg: "bg-warning-bg", border: "border-warning/20", text: "text-warning" },
  low: { bg: "bg-danger-bg", border: "border-danger/20", text: "text-danger" },
} as const;
```

**Adapted for agent status:**
```typescript
const STATUS_STYLES = {
  queued: "bg-surface-2 border-line-soft text-ink-soft",
  running: "bg-brand-soft border-brand-soft-border text-brand",
  completed: "bg-success-bg border-success/20 text-success",
  error: "bg-danger-bg border-danger/20 text-danger",
} as const;
```

**Card structure pattern** (lines 50-58 of `memory-card.tsx`):
```typescript
<div
  className={cn(
    "group relative rounded-lg border bg-surface-card p-4 shadow-card transition-shadow duration-[160ms]",
    // dynamic class selection
  )}
>
```

**Font utility eyebrow pattern** (lines 71-72 of `memory-card.tsx`):
```typescript
<span className="inline-flex items-center rounded-sm border border-line-soft bg-surface-2 px-2 py-0.5 font-utility text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-soft">
```

---

### `frontend/src/components/orchestration/agent-detail-panel.tsx` (component, request-response)

**Analog:** `frontend/src/components/layout/app-shell-right-sidebar.tsx` (DetailsPanel, lines 166-183)

**Section heading pattern** (line 169):
```typescript
<div className="space-y-5">
  <p className={headingClassName}>Details</p>
  <div className="space-y-4">
    {/* content items */}
  </div>
</div>
```

**Agent list display pattern** (lines 83-124 of `extraction-progress.tsx`):
```typescript
<ul className="space-y-2" aria-label="Extraction agent progress">
  {visibleAgents.map((agentType) => {
    const status = agentStatuses[agentType];
    const memoryCount = agentMemoryCounts[agentType];
    return (
      <li key={agentType} className="flex items-center justify-between rounded-md px-3 py-2 transition-colors duration-[160ms]">
        {/* icon + label + badge */}
      </li>
    );
  })}
</ul>
```

---

### `frontend/src/components/timeline/timeline-entry.tsx` (component, request-response)

**Analog:** `frontend/src/components/memories/memory-card.tsx`

**Card with expand/collapse pattern** (from `memory-card.tsx` base + AnimatePresence from `onboarding-page.tsx`):
```typescript
// Title, badges, summary from memory-card.tsx pattern (lines 97-111):
<h3 className="text-[14px] font-semibold leading-snug text-ink">{memory.title}</h3>
<p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-ink-soft">
  {memory.summary}
</p>
<div className="mt-2 flex items-center gap-2 text-[11px] text-ink-muted">
  <span className="font-utility uppercase tracking-[0.08em]">{memory.agent_type}</span>
</div>
```

**Expand/collapse interaction pattern** (from `onboarding-page.tsx` lines 335-345):
```typescript
<AnimatePresence>
  {isExpanded && (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
    >
      {/* evidence spans, confidence_reasoning, source links */}
    </motion.div>
  )}
</AnimatePresence>
```

---

### `frontend/src/components/memory-browser/filter-bar.tsx` (component, request-response)

**Analog:** `frontend/src/components/memories/memory-list.tsx` (lines 100-129)

**Filter chip row pattern** (lines 107-129 of `memory-list.tsx`):
```typescript
<div className="flex flex-col gap-3 sm:flex-row sm:items-center">
  <SearchBar value={searchInput} onChange={setSearchInput} className="sm:w-72" />

  <div className="flex flex-wrap items-center gap-2">
    {CONFIDENCE_FILTERS.map((level) => (
      <FilterChip
        key={level}
        label={level === "all" ? "All confidence" : level}
        active={confidenceFilter === level}
        onClick={() => setConfidenceFilter(level)}
      />
    ))}
  </div>
</div>
```

**Filter chip component pattern** (lines 181-204 of `memory-list.tsx`):
```typescript
function FilterChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-sm border px-2 py-0.5 font-utility text-[11px] font-semibold uppercase tracking-[0.08em] transition-colors duration-[160ms]",
        active
          ? "border-brand/30 bg-brand-soft text-brand"
          : "border-line-soft bg-surface-2 text-ink-muted hover:text-ink-soft",
      )}
    >
      {label}
    </button>
  );
}
```

---

### `frontend/src/components/memory-browser/filter-chip-row.tsx` (component, request-response)

**Analog:** `frontend/src/components/memories/memory-list.tsx` (FilterChip at lines 181-204)

Extend this pattern with dismissable chips (add X button per chip, semantic colors per filter type).

---

### `frontend/src/components/dashboard/stat-card-grid.tsx` (component, request-response)

**Analog:** `frontend/src/components/onboarding/scan-completion-summary.tsx`

**Grid layout with motion reveal** (lines 54-56 of `scan-completion-summary.tsx`):
```typescript
<div className="grid gap-6 sm:grid-cols-2">
  <motion.div
    initial={{ opacity: 0, y: 8 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.28, ease: REVEAL_EASE }}
    className="flex flex-col gap-4"
  >
```

**Stat display pattern** (lines 73-81 of `scan-completion-summary.tsx`):
```typescript
<p className="font-display text-[48px] font-semibold leading-[1.02] text-ink sm:text-[56px]">
  {totalArtifacts.toLocaleString()}
</p>
<p className="mt-1 text-[15px] leading-normal text-ink-soft">artifacts collected</p>
```

---

### `frontend/src/hooks/use-repo-overview.ts` (hook, request-response)

**Analog:** `frontend/src/hooks/use-memory-actions.ts` (lines 15-32)

**Query key factory pattern** (lines 15-19 of `use-memory-actions.ts`):
```typescript
export const memoryKeys = {
  all: ["memories"] as const,
  list: (params: FetchMemoriesParams) => ["memories", "list", params] as const,
  detail: (id: string) => ["memories", "detail", id] as const,
};
```

**Adapted for dashboard:**
```typescript
export const dashboardKeys = {
  all: ["dashboard"] as const,
  overview: (repoId: string) => ["dashboard", "overview", repoId] as const,
  memories: (repoId: string, filters: MemoryFilters) => ["dashboard", "memories", repoId, filters] as const,
  timeline: (repoId: string) => ["dashboard", "timeline", repoId] as const,
};
```

**useQuery hook pattern** (lines 26-32 of `use-memory-actions.ts`):
```typescript
export function useMemoriesQuery(params: FetchMemoriesParams) {
  return useQuery({
    queryKey: memoryKeys.list(params),
    queryFn: () => fetchMemories(params),
    enabled: Boolean(params.scanId),
  });
}
```

---

### `frontend/src/hooks/use-repo-memories.ts` (hook, request-response)

**Analog:** `frontend/src/hooks/use-memory-actions.ts`

**useInfiniteQuery pattern** (from RESEARCH.md, adapted to project conventions):
```typescript
import { useInfiniteQuery } from "@tanstack/react-query";
import { fetchRepoMemories } from "@/api/dashboard";
import { dashboardKeys } from "./use-repo-overview";

export function useRepoMemories(repoId: string, filters: MemoryFilters) {
  return useInfiniteQuery({
    queryKey: dashboardKeys.memories(repoId, filters),
    queryFn: ({ pageParam }) => fetchRepoMemories(repoId, filters, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    enabled: Boolean(repoId),
  });
}
```

---

### `frontend/src/hooks/use-repo-timeline.ts` (hook, request-response)

**Analog:** `frontend/src/hooks/use-memory-actions.ts` (lines 26-32)

Same `useQuery` pattern as `use-repo-overview.ts` but targeting the timeline endpoint.

---

### `frontend/src/api/dashboard.ts` (adapter, request-response)

**Analog:** `frontend/src/api/repos.ts`

**Full adapter file pattern** (lines 1-63 of `repos.ts`):
```typescript
// ABOUTME: API adapter for dashboard endpoints (overview, memories, timeline).
// ABOUTME: Wraps generated SDK calls and returns stable domain types with structured error handling.

import {
  getRepoOverview as getRepoOverviewSdk,
  listRepoMemories as listRepoMemoriesSdk,
  getRepoTimeline as getRepoTimelineSdk,
} from "@shared/api/generated/sdk.gen";
import type {
  OverviewStatsRead,
  PaginatedMemoryResponse,
  TimelineEntryRead,
} from "@shared/api/generated/types.gen";
import { logger } from "@/lib/logger";

export class ApiError extends Error {
  readonly statusCode: number;
  readonly detail: unknown;

  constructor(message: string, statusCode: number, detail: unknown) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.detail = detail;
  }
}

function extractStatusCode(error: unknown): number {
  if (error && typeof error === "object" && "status" in error) {
    return (error as { status: number }).status;
  }
  return 0;
}

export async function fetchRepoOverview(repoId: string): Promise<OverviewStatsRead> {
  try {
    const result = await getRepoOverviewSdk({ path: { repository_id: repoId } });
    return result.data as OverviewStatsRead;
  } catch (error: unknown) {
    logger.error("fetchRepoOverview failed", { repoId });
    throw new ApiError("Failed to fetch repo overview", extractStatusCode(error), error);
  }
}
```

---

### `frontend/src/app/router.tsx` (modified - route, config)

**Existing route tree pattern** (lines 11-28 of `router.tsx`):
```typescript
export const routes = [
  {
    path: "/",
    element: <RootLayout />,
    errorElement: <RouteErrorBoundary />,
    children: [
      { index: true, element: <OnboardingPage /> },
      {
        element: <AppShellLayout />,
        children: [
          { path: "design-system", element: <DesignSystemPage /> },
          { path: "memories", element: <MemoriesPage /> },
          // ADD new repo-scoped routes:
          { path: "repos/:repoId/overview", element: <RepoOverviewPage /> },
          { path: "repos/:repoId/memories", element: <MemoryBrowserPage /> },
          { path: "repos/:repoId/timeline", element: <DecisionTimelinePage /> },
        ],
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
] satisfies RouteObject[];
```

---

### `frontend/src/components/layout/app-shell-sidebar.tsx` (modified - layout, config)

**Route items array pattern** (lines 40-42 of `app-shell-sidebar.tsx`):
```typescript
const routeItems: AppSidebarRouteItem[] = [
  { to: "/design-system", label: "Design System", icon: AppWindow },
];
```

**Expanded panel with grouped sections** (lines 280-310 DefaultPanel):
```typescript
function DefaultPanel({
  headingClassName,
  isInteractive,
}: {
  headingClassName: string;
  isInteractive: boolean;
}) {
  return (
    <div className="space-y-5">
      <p className={headingClassName}>Workspace</p>
      <div className="space-y-4">
        {routeItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            tabIndex={isInteractive ? undefined : -1}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-2 rounded-xs px-2 py-2 font-utility text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-soft transition-colors duration-120 hover:bg-surface-2 hover:text-ink overflow-hidden",
                isActive && "bg-brand-soft text-brand",
              )
            }
          >
            <item.icon className="size-4 shrink-0" />
            <span className="truncate">{item.label}</span>
          </NavLink>
        ))}
      </div>
    </div>
  );
}
```

**Extension point:** Add a "Dashboard" section with repo-scoped items above "Workspace" using the same heading + NavLink list pattern.

---

### `backend/app/api/v1/repos.py` (extended - controller, request-response)

**Analog:** `backend/app/api/v1/memories.py`

**Router declaration pattern** (line 34 of `memories.py`):
```python
router = APIRouter(prefix="/memories", tags=["memories"])
```

**Session ownership check pattern** (lines 42-53 of `memories.py`):
```python
async def _assert_scan_ownership(db: AsyncSession, scan_id: uuid.UUID, session_id: uuid.UUID) -> None:
    """Verify the scan belongs to the caller's session; raise 404 otherwise."""
    result = await db.execute(
        select(Scan.id)
        .join(Scan.repository)
        .where(
            Scan.id == scan_id,
            Repository.session_id == session_id,
        )
    )
    if result.scalar_one_or_none() is None:
        raise HTTPException(status_code=404, detail="Scan not found.")
```

**Adapted for repos:**
```python
async def _get_owned_repo(db: AsyncSession, repository_id: uuid.UUID, session_id: uuid.UUID) -> Repository:
    """Verify repository belongs to the caller's session; raise 404 otherwise."""
    result = await db.execute(
        select(Repository).where(
            Repository.id == repository_id,
            Repository.session_id == session_id,
        )
    )
    repo = result.scalar_one_or_none()
    if repo is None:
        raise HTTPException(status_code=404, detail="Repository not found.")
    return repo
```

**GET endpoint with filters pattern** (lines 61-154 of `memories.py`):
```python
@router.get(
    "",
    response_model=list[MemoryRead],
    operation_id="listMemories",
)
async def list_memories(
    db: DbSession,
    browser_session: BrowserSessionDep,
    scan_id: Annotated[uuid.UUID, Query(description="Filter memories by scan ID")],
    confidence_level: Annotated[str | None, Query(description="...")] = None,
    memory_type: Annotated[str | None, Query(description="...")] = None,
    status: Annotated[str | None, Query(description="...")] = None,
    search: Annotated[str | None, Query(description="...")] = None,
    limit: Annotated[int, Query(ge=1, le=200, description="Max results")] = 50,
    offset: Annotated[int, Query(ge=0, description="...")] = 0,
) -> list[MemoryRead]:
```

**Query building with conditional filters** (lines 80-133 of `memories.py`):
```python
stmt = (
    select(Memory.id, Memory.memory_type, ...)
    .join(ExtractionRun, Memory.extraction_run_id == ExtractionRun.id)
    .where(Memory.scan_id == scan_id)
)

if confidence_level is not None:
    stmt = stmt.where(Memory.confidence_level == confidence_level)
if memory_type is not None:
    stmt = stmt.where(Memory.memory_type == memory_type)
# ... more filters

stmt = stmt.order_by(Memory.created_at.desc())
stmt = stmt.limit(limit).offset(offset)

result = await db.execute(stmt)
rows = result.all()
```

---

### `backend/app/schemas/dashboard.py` (model, transform)

**Analog:** `backend/app/schemas/memory.py`

**DTO class pattern** (lines 1-59 of `memory.py`):
```python
# ABOUTME: Pydantic response DTOs for the Dashboard API surface.
# ABOUTME: OverviewStatsRead, PaginatedMemoryResponse, and TimelineEntryRead.

from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel


class OverviewStatsRead(BaseModel):
    """Aggregated stats for the repository overview dashboard."""

    total_memories: int
    memories_by_type: dict[str, int]
    memories_by_status: dict[str, int]
    memories_by_confidence: dict[str, int]
    last_scan_at: datetime | None
    total_scans: int
    source_health: list[SourceHealthRead]

    model_config = {"from_attributes": True}


class SourceHealthRead(BaseModel):
    """Health status for a single source type."""

    source_type: str
    artifact_count: int
    last_fetched_at: datetime | None
    status: str  # "healthy" | "stale" | "failed"


class PaginatedMemoryResponse(BaseModel):
    """Cursor-paginated memory response."""

    items: list[MemoryRead]
    next_cursor: str | None


class TimelineEntryRead(BaseModel):
    """Single timeline entry (Decision or RejectedApproach)."""

    id: uuid.UUID
    memory_type: str  # "decision" or "rejected_approach"
    title: str
    summary: str
    confidence_level: str
    confidence_reasoning: str
    evidence_spans: list[EvidenceSpanRead]
    source_artifact_ids: list[str]
    created_at: datetime

    model_config = {"from_attributes": True}
```

---

### `backend/app/services/dashboard_service.py` (service, CRUD)

**Analog:** `backend/app/services/memory_curation.py` (lines 1-29)

**Service module structure** (lines 1-29 of `memory_curation.py`):
```python
# ABOUTME: Aggregation queries for the dashboard overview, memory browser, and timeline.
# ABOUTME: Returns DTOs for stats, filtered memories with cursor pagination, and chronological decisions.

from __future__ import annotations

import uuid
from typing import TYPE_CHECKING

from sqlalchemy import func, select

from app.db.models.memory import Memory, MemoryStatus, MemoryType
from app.db.models.scan import Scan
from app.db.models.extraction_run import ExtractionRun
from app.logging import get_logger

if TYPE_CHECKING:
    from sqlalchemy.ext.asyncio import AsyncSession

_logger = get_logger("app.services.dashboard_service")
```

---

### `backend/app/api/v1/__init__.py` (modified - registration)

**Router registration pattern** (lines 1-14 of `router.py`):
```python
# Already uses:
from app.api.v1 import auth, memories, repos, scans

api_router = APIRouter(prefix="/v1")
api_router.include_router(auth.router)
api_router.include_router(memories.router)
api_router.include_router(repos.router)
api_router.include_router(scans.router)
```

No new router file needed; the new endpoints extend `repos.py` which is already registered.

---

## Shared Patterns

### Authentication / Session Ownership
**Source:** `backend/app/api/deps.py` (lines 1-25) + `backend/app/api/v1/memories.py` (lines 42-53)
**Apply to:** All new backend endpoints in `repos.py`
```python
from app.api.deps import BrowserSessionDep, DbSession

# Every endpoint receives these via dependency injection:
async def endpoint(
    repository_id: uuid.UUID,
    db: DbSession,
    browser_session: BrowserSessionDep,
) -> ResponseDTO:
    # Verify ownership first
    repo = await _get_owned_repo(db, repository_id, browser_session.id)
    # ... proceed with query
```

### Error Handling (Frontend)
**Source:** `frontend/src/api/repos.ts` (lines 16-33)
**Apply to:** `frontend/src/api/dashboard.ts`
```typescript
export class ApiError extends Error {
  readonly statusCode: number;
  readonly detail: unknown;

  constructor(message: string, statusCode: number, detail: unknown) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.detail = detail;
  }
}

function extractStatusCode(error: unknown): number {
  if (error && typeof error === "object" && "status" in error) {
    return (error as { status: number }).status;
  }
  return 0;
}
```

### Design System Card Pattern
**Source:** `frontend/src/components/memories/memory-card.tsx` (lines 50-58)
**Apply to:** All dashboard cards (stat-card, timeline-entry, agent-node)
```typescript
<div
  className={cn(
    "group relative rounded-lg border bg-surface-card p-4 shadow-card transition-shadow duration-[160ms]",
    // variant-specific classes
  )}
>
```

### Design System Chip Pattern
**Source:** `frontend/src/components/memories/memory-list.tsx` (lines 181-204)
**Apply to:** `filter-chip-row.tsx`, confidence/status badges everywhere
```typescript
<button
  type="button"
  onClick={onClick}
  className={cn(
    "rounded-sm border px-2 py-0.5 font-utility text-[11px] font-semibold uppercase tracking-[0.08em] transition-colors duration-[160ms]",
    active
      ? "border-brand/30 bg-brand-soft text-brand"
      : "border-line-soft bg-surface-2 text-ink-muted hover:text-ink-soft",
  )}
>
  {label}
</button>
```

### Motion Reveal Animation
**Source:** `frontend/src/components/onboarding/scan-completion-summary.tsx` (lines 56-60)
**Apply to:** All animated dashboard content reveals (stat cards, timeline entries, panel collapse)
```typescript
const REVEAL_EASE = [0.22, 1, 0.36, 1] as const;

<motion.div
  initial={{ opacity: 0, y: 8 }}
  animate={{ opacity: 1, y: 0 }}
  transition={{ duration: 0.28, ease: REVEAL_EASE }}
>
```

### TanStack Query Key Factory
**Source:** `frontend/src/hooks/use-memory-actions.ts` (lines 15-19)
**Apply to:** All new hooks (use-repo-overview, use-repo-memories, use-repo-timeline)
```typescript
export const dashboardKeys = {
  all: ["dashboard"] as const,
  overview: (repoId: string) => ["dashboard", "overview", repoId] as const,
  memories: (repoId: string, filters: MemoryFilters) => ["dashboard", "memories", repoId, filters] as const,
  timeline: (repoId: string) => ["dashboard", "timeline", repoId] as const,
};
```

### SSE Stream Consumption
**Source:** `frontend/src/hooks/use-scan-stream.ts` (lines 57-318)
**Apply to:** `orchestration-panel.tsx` - reuse existing hook, derive DAG state from its output
```typescript
import { useScanStream, type ScanProgressState } from "@/hooks/use-scan-stream";

// Derive React Flow node data from existing SSE state
function deriveNodes(state: ScanProgressState): AgentNodeData[] {
  // Use state.agentStatuses and state.agentMemoryCounts
}
```

### Backend Conditional Query Filters
**Source:** `backend/app/api/v1/memories.py` (lines 97-133)
**Apply to:** New `GET /repos/:repoId/memories` endpoint
```python
# Apply filters conditionally
if confidence_level is not None:
    stmt = stmt.where(Memory.confidence_level == confidence_level)
if memory_type is not None:
    stmt = stmt.where(Memory.memory_type == memory_type)
if status is not None:
    stmt = stmt.where(Memory.status == status)
if search is not None and search.strip():
    # pg_trgm search or LIKE fallback
```

## No Analog Found

Files with no close match in the codebase (planner should use RESEARCH.md patterns instead):

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| `frontend/src/components/orchestration/animated-edge.tsx` | component | event-driven | No React Flow custom edge exists yet. Use RESEARCH.md Pattern 3 (BaseEdge + dasharray). |
| `frontend/src/components/orchestration/dag-layout.ts` | utility | transform | No dagre layout utility exists yet. Use RESEARCH.md Pattern 2 (dagre graphlib LR). |
| `frontend/src/components/timeline/timeline-connector.tsx` | component | static | No vertical timeline line component exists. Use CSS border-left or absolute positioning. |

## Metadata

**Analog search scope:** `frontend/src/`, `backend/app/`
**Files scanned:** ~50 (pages, components, hooks, api adapters, backend routes, schemas, services)
**Pattern extraction date:** 2026-05-17
