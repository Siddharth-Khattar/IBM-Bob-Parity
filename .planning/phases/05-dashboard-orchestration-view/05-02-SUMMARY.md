---
phase: 05-dashboard-orchestration-view
plan: 02
subsystem: orchestration
tags: [dag, react-flow, sse, animation, orchestration]
dependency_graph:
  requires: [05-01]
  provides: [orchestration-panel, dag-layout, agent-detail-sidebar]
  affects: [05-04]
tech_stack:
  added: ["@xyflow/react", "@dagrejs/dagre"]
  patterns: [module-level-nodeTypes, dagre-auto-layout, animated-edge, prefers-reduced-motion]
key_files:
  created:
    - frontend/src/components/orchestration/dag-layout.ts
    - frontend/src/components/orchestration/agent-node.tsx
    - frontend/src/components/orchestration/dispatcher-node.tsx
    - frontend/src/components/orchestration/merger-node.tsx
    - frontend/src/components/orchestration/animated-edge.tsx
    - frontend/src/components/orchestration/orchestration-panel.tsx
    - frontend/src/components/orchestration/agent-detail-panel.tsx
  modified:
    - frontend/src/pages/repo-overview-page.tsx
    - frontend/src/styles/globals.css
    - frontend/package.json
decisions:
  - "nodeTypes and edgeTypes defined at module level to prevent React Flow re-mount on every render"
  - "Agent pulse and dash-offset animations respect prefers-reduced-motion media query"
  - "Dagre auto-layout with top-to-bottom direction for grouped agent-type DAG"
metrics:
  duration: "7 min"
  completed: "2026-05-17T12:00:00Z"
  tasks_completed: 2
  tasks_total: 2
  files_created: 7
  files_modified: 3
---

# Phase 05 Plan 02: Orchestration DAG Panel Summary

**One-liner:** React Flow orchestration DAG panel with dagre auto-layout, custom agent/dispatcher/merger nodes, animated edges, agent detail sidebar, and live SSE state integration.

## Completed Tasks

| # | Task | Commit | Key Outcome |
|---|------|--------|-------------|
| 1 | Install React Flow + dagre, create DAG layout utility and custom node/edge components | e628bef | dag-layout.ts with dagre positioning, AgentNode, DispatcherNode, MergerNode, AnimatedEdge |
| 2 | Orchestration panel with live SSE state, agent detail sidebar, and integration into Overview page | e628bef | OrchestrationPanel with SSE-driven lifecycle statuses, AgentDetailPanel sidebar, embedded in RepoOverviewPage |

## Architecture

The orchestration panel provides a live visualization of the extraction pipeline:

1. **DAG layout**: `dag-layout.ts` uses dagre to compute node positions from a declarative graph definition. The layout flows top-to-bottom with the dispatcher at the root, specialist agents in the middle tier, and the merger at the bottom.

2. **Custom nodes**: Three node types map to pipeline roles. `DispatcherNode` represents the fan-out coordinator, `AgentNode` renders each specialist with lifecycle status (idle/running/complete/error) and artifact counters, and `MergerNode` shows the dedup/activation gate.

3. **Animated edges**: `AnimatedEdge` uses CSS dash-offset animation to show data flow direction. Animations pause when the agent is idle and respect `prefers-reduced-motion` for accessibility.

4. **Detail sidebar**: Clicking any agent node opens `AgentDetailPanel` showing inputs, progress percentage, outputs, and entities scanned for that agent.

5. **SSE integration**: The panel subscribes to extraction SSE events to update agent lifecycle statuses in real time. Node colors and pulse animations reflect current processing state.

## Deviations from Plan

None - plan executed as written.

## Verification Results

- `make typecheck`: 0 errors
- `make lint`: All checks passed
- `make build-frontend`: Production build succeeded
- React Flow renders without console errors

## Self-Check: PASSED
