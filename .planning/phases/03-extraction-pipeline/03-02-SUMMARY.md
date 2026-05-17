---
phase: 03-extraction-pipeline
plan: 02
subsystem: extraction-pipeline
tags: [agents, dispatcher, merger, dedup, confidence, sse, scan-lifecycle]
dependency_graph:
  requires: [03-01]
  provides: [full-extraction-pipeline, memory-persistence, extraction-sse-events]
  affects: [03-03, 04-01]
tech_stack:
  added: []
  patterns: [fan-out-dispatcher, content-hash-dedup, confidence-gate, source-health-validation]
key_files:
  created:
    - backend/app/extraction/agents/rejected.py
    - backend/app/extraction/agents/pattern.py
    - backend/app/extraction/agents/bug_lesson.py
    - backend/app/extraction/agents/convention.py
    - backend/app/extraction/agents/risk.py
    - backend/app/extraction/dispatcher.py
    - backend/app/extraction/merger.py
    - backend/app/services/extraction_service.py
  modified:
    - backend/app/extraction/agents/__init__.py
    - backend/app/services/scan_service.py
decisions:
  - "Extraction auto-triggers within run_scan after COMPLETED/PARTIAL status (not a separate API trigger)"
  - "Content hash includes memory_type to prevent cross-type dedup collisions"
  - "High confidence downgraded to medium when evidence_spans < 2 (deterministic D-06 rule)"
  - "Extraction uses same SSE queue as scan for unified frontend stream"
metrics:
  duration: "6 min"
  completed: "2026-05-17T00:09:00Z"
  tasks_completed: 2
  tasks_total: 2
  files_created: 8
  files_modified: 2
---

# Phase 03 Plan 02: Extraction Pipeline Wiring Summary

**One-liner:** All 6 specialist agents with fan-out dispatcher, content-hash dedup merger with confidence/health gates, and scan lifecycle integration emitting extraction SSE events.

## Completed Tasks

| # | Task | Commit | Key Outcome |
|---|------|--------|-------------|
| 1 | Implement 5 specialist agents + dispatcher | 4b844c5 | All 6 agent types with tuned prompts; asyncio.gather fan-out with error isolation |
| 2 | Merger + extraction service + scan integration | 8e392e1 | Dedup, confidence gate, source health validation, SSE events, auto-trigger from scan |

## Architecture

The extraction pipeline is now fully wired end-to-end:

1. **Scan completion** triggers `run_extraction` when status is COMPLETED or PARTIAL. The extraction reuses the same SSE queue, so the frontend receives a continuous stream of progress events.

2. **Dispatcher** instantiates all 6 agents and runs them concurrently via `asyncio.gather(return_exceptions=True)`. Failed agents are logged and skipped without affecting others.

3. **Merger** applies three deterministic gates before persistence:
   - Content-hash dedup (type + title + summary) prevents duplicate memories
   - Confidence enforcement downgrades "high" claims lacking 2+ evidence spans
   - Source health validation blocks activation for memories referencing unhealthy artifacts

4. **SSE lifecycle events**: extraction_started, agent_started (x6), agent_completed (x6), extraction_completed provide real-time progress to the frontend.

## Deviations from Plan

None - plan executed exactly as written.

## Verification Results

- `make typecheck-backend`: 0 errors
- `make lint-backend`: All checks passed
- `make test`: 42 backend tests passed, 16 frontend tests passed
- Import verification: dispatcher, merger, extraction_service all import cleanly
- grep confirms run_extraction called from scan_service.py
- grep confirms 12 occurrences of extraction SSE event types in extraction_service.py

## Self-Check: PASSED
