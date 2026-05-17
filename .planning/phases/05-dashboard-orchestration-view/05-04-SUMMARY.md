---
phase: 05-dashboard-orchestration-view
plan: 04
subsystem: timeline
tags: [timeline, decisions, expand-collapse, rejected-approach, evidence]
dependency_graph:
  requires: [05-02, 05-03]
  provides: [decision-timeline-page, timeline-endpoint, post-scan-cta]
  affects: []
tech_stack:
  added: []
  patterns: [expand-collapse-entries, date-grouped-timeline, rejected-approach-dimming, evidence-highlight]
key_files:
  created:
    - frontend/src/hooks/use-repo-timeline.ts
    - frontend/src/pages/decision-timeline-page.tsx
    - frontend/src/components/timeline/timeline-entry.tsx
    - frontend/src/components/timeline/timeline-connector.tsx
    - frontend/src/components/timeline/timeline-date-marker.tsx
  modified:
    - backend/app/schemas/dashboard.py
    - backend/app/services/dashboard_service.py
    - backend/app/api/v1/repos.py
    - frontend/src/api/dashboard.ts
    - frontend/src/app/router.tsx
    - frontend/src/components/onboarding/scan-completion-summary.tsx
    - frontend/src/pages/onboarding-page.tsx
decisions:
  - "Rejected approaches rendered with dimmed opacity and strikethrough to visually differentiate from accepted decisions"
  - "Evidence spans highlighted with bg-warning-bg for quick identification of source-backed detail"
  - "Post-scan CTA updated from 'Explore Repository' to 'View Repository Dashboard' for dashboard-first navigation"
metrics:
  duration: "6 min"
  completed: "2026-05-17T12:00:00Z"
  tasks_completed: 2
  tasks_total: 2
  files_created: 5
  files_modified: 7
---

# Phase 05 Plan 04: Decision Timeline Summary

**One-liner:** Backend timeline endpoint with TimelineEntryRead DTO, frontend decision timeline page with expandable summary-first entries, date markers, rejected approach styling, evidence highlighting, and updated post-scan CTA.

## Completed Tasks

| # | Task | Commit | Key Outcome |
|---|------|--------|-------------|
| 1 | Backend timeline endpoint and frontend timeline page with expandable entries | 2dc5609 | GET /{repository_id}/timeline, TimelineEntryRead DTO, DecisionTimelinePage with TimelineEntry, TimelineConnector, TimelineDateMarker |
| 2 | Update post-scan CTA navigation and final integration verification | 2dc5609 | ScanCompletionSummary CTA navigates to /repos/:repoId/overview, router placeholder replaced with DecisionTimelinePage |

## Architecture

The decision timeline surfaces chronological decision history for a repository:

1. **Backend endpoint**: `get_timeline_entries` queries Decision and Rejected Approach memories ordered by creation date, returning `TimelineEntryRead` DTOs with title, summary, rationale, evidence spans, source references, and memory type.

2. **Timeline layout**: `DecisionTimelinePage` renders entries in a vertical timeline with `TimelineConnector` lines and `TimelineDateMarker` separators grouping entries by date.

3. **Expand/collapse**: Each `TimelineEntry` shows a summary-first card that expands on click to reveal full rationale, evidence spans, and source artifact references. The collapsed view provides enough context for quick scanning.

4. **Visual differentiation**: Rejected approaches appear with reduced opacity and strikethrough title styling, making them instantly distinguishable from accepted decisions. Evidence spans within expanded entries use `bg-warning-bg` highlighting.

5. **Post-scan CTA**: The `ScanCompletionSummary` component's primary CTA was updated to "View Repository Dashboard" linking to `/repos/:repoId/overview`, directing users into the dashboard rather than a generic explore view.

## Deviations from Plan

None - plan executed as written.

## Verification Results

- `make typecheck`: 0 errors (backend + frontend)
- `make lint`: All checks passed
- `make test`: All tests passed
- Post-scan CTA navigation verified end-to-end

## Self-Check: PASSED
