# Phase 5: Dashboard & Orchestration View - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-05-17
**Phase:** 5-Dashboard & Orchestration View
**Areas discussed:** Dashboard navigation, Agent DAG visualization, Decision Timeline format, Scope & data model

---

## Dashboard Navigation

| Option | Description | Selected |
|--------|-------------|----------|
| Horizontal tab bar | Tabs below topbar, each view a sub-route | |
| Sidebar sections | Add 4 views as sidebar menu items under "Dashboard" group | ✓ |
| Top-level routes with breadcrumbs | Each view its own page, sidebar shows all as peers | |

**User's choice:** Sidebar sections
**Notes:** Extends existing AppShellSidebar pattern naturally.

### Orchestration placement

| Option | Description | Selected |
|--------|-------------|----------|
| Separate sidebar item | Own route at /dashboard/orchestration | |
| Panel within Overview | Collapsible section below repo stats in Overview page | ✓ |
| You decide | Let planner determine | |

**User's choice:** Panel within Overview

### Orchestration visibility

| Option | Description | Selected |
|--------|-------------|----------|
| Always visible | Always rendered, shows idle state when no scan active | |
| Only during active scans | Appears dynamically, collapses to summary when idle | |
| Collapsible (default expanded during scan) | Always present, auto-expands on scan start | ✓ |

**User's choice:** Collapsible (default expanded during scan)

### Agent detail panel

| Option | Description | Selected |
|--------|-------------|----------|
| Right sidebar slot | Reuses AppShellRightSidebar, pushes content left | ✓ |
| Flyout overlay | Slides over content, dismisses on click-outside | |

**User's choice:** Right sidebar slot

---

## Agent DAG Visualization

### Rendering approach

| Option | Description | Selected |
|--------|-------------|----------|
| Custom SVG/CSS layout | Hand-crafted for fixed topology, no library dependency | |
| React Flow | Full graph library with pan/zoom, animated edges, custom nodes | ✓ |
| Static grouped cards | Horizontal row of status cards grouped by lifecycle stage | |

**User's choice:** React Flow

### Node content

| Option | Description | Selected |
|--------|-------------|----------|
| Compact: icon + name + status dot | Minimal, counters on hover/sidebar | |
| Rich: name + progress bar + memory count | Each node shows progress and output count | ✓ |
| You decide | Let planner pick | |

**User's choice:** Rich nodes with progress bar + memory count

### Animation

| Option | Description | Selected |
|--------|-------------|----------|
| Animated edges + node pulse | Dashed flow on edges, gentle node pulse, checkmark transition | ✓ |
| Status color transitions only | Smooth color changes, no edge animation | |
| You decide | Let implementer balance | |

**User's choice:** Animated edges + node pulse

### Idle state

| Option | Description | Selected |
|--------|-------------|----------|
| Last run summary | Shows completed DAG from most recent extraction | ✓ |
| Empty state with CTA | Placeholder with link to start scan | |
| Historical replay | Last run data + replay animation button | |

**User's choice:** Last run summary

### Layout direction

| Option | Description | Selected |
|--------|-------------|----------|
| Left to right | Dispatcher → agents → merger horizontally | ✓ |
| Top to bottom | Traditional vertical DAG | |

**User's choice:** Left to right

---

## Decision Timeline Format

### Visual structure

| Option | Description | Selected |
|--------|-------------|----------|
| Vertical timeline with connector line | Date markers + connector line + branching cards | ✓ |
| Grouped list by time period | Flat cards under date headers | |
| Swimlane by scope/module | Horizontal lanes per module | |

**User's choice:** Vertical timeline with connector line

### Collapsed entry content

| Option | Description | Selected |
|--------|-------------|----------|
| Title + confidence chip + scope tag | One line, minimal | |
| Title + one-line summary + source count | Two lines, more context | ✓ |
| Title + summary + participants | Richer with author/reviewer info | |

**User's choice:** Title + one-line summary + source count

### Expanded detail

| Option | Description | Selected |
|--------|-------------|----------|
| Full rationale + evidence spans + source links | Complete detail with highlighted snippets | ✓ |
| Rationale + source links (no inline evidence) | Lighter, click-through for evidence | |
| You decide | Let implementer determine depth | |

**User's choice:** Full rationale + evidence spans + source links

### Memory types shown

| Option | Description | Selected |
|--------|-------------|----------|
| Decisions only | Pure decision timeline | |
| Decisions + Rejected Approaches | Both, rejected shown as dimmed/struck entries | ✓ |
| All types chronologically | Every memory type, differentiated by icon | |

**User's choice:** Decisions + Rejected Approaches

---

## Scope & Data Model

### Dashboard scope

| Option | Description | Selected |
|--------|-------------|----------|
| Single repo (repo-scoped) | One repo at a time, sidebar lists repos | ✓ |
| All repos (session-scoped) | Aggregates all scanned repos | |
| You decide | Let planner determine | |

**User's choice:** Single repo (repo-scoped)

### Memory aggregation

| Option | Description | Selected |
|--------|-------------|----------|
| Aggregate all scans, scan as optional filter | Default shows all memories for repo | ✓ |
| Default to latest scan, switchable | Most recent scan default with picker | |
| Always aggregated, no scan filter | Memories belong to repo, scan only in detail | |

**User's choice:** Aggregate all scans, scan as optional filter

### Entry point after scan

| Option | Description | Selected |
|--------|-------------|----------|
| Directly to Overview tab | CTA navigates to /repos/:repoId/overview | ✓ |
| To Memory Browser | CTA goes to Memory Browser pre-filtered | |
| To Overview with scan highlight | Overview with auto-scroll to completed scan | |

**User's choice:** Directly to Overview tab

### Filter UX

| Option | Description | Selected |
|--------|-------------|----------|
| Filter bar with chips | Horizontal bar, active filters as removable chips | ✓ |
| Sidebar filter panel | Persistent left panel with stacked filter groups | |
| You decide | Let planner determine | |

**User's choice:** Filter bar with chips

### URL structure

| Option | Description | Selected |
|--------|-------------|----------|
| /dashboard/:repoId/... | Nested under dashboard | |
| /repos/:repoId/... | Entity-centric naming | ✓ |
| /:repoId/... | Short URLs at root level | |

**User's choice:** /repos/:repoId/overview, /memories, /timeline

### API design for repo-scoped memories

| Option | Description | Selected |
|--------|-------------|----------|
| Extend existing endpoint | Make scanId optional, add repoId | |
| New repo-scoped endpoint | GET /repos/:repoId/memories alongside existing | ✓ |
| You decide | Let planner pick | |

**User's choice:** New repo-scoped endpoint

---

## Claude's Discretion

- Exact React Flow node dimensions and spacing
- Timeline date marker granularity (day vs week vs month grouping)
- Filter dropdown styling and animation
- Sidebar repo list ordering (alphabetical vs recent)
- Orchestration panel collapse/expand animation easing
- Memory Browser pagination strategy (infinite scroll vs page numbers)

## Deferred Ideas

None — discussion stayed within phase scope.
