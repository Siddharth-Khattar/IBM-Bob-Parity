---
phase: 03-extraction-pipeline
plan: 03
subsystem: extraction-pipeline
tags: [api, memories, provenance, sse, extraction-ui]
dependency_graph:
  requires: [03-02]
  provides: [memory-api, extraction-progress-ui]
  affects: [04-01]
tech_stack:
  added: []
  patterns: [annotated-query-params, session-ownership-join, sse-extraction-events]
key_files:
  created:
    - backend/app/schemas/memory.py
    - backend/app/api/v1/memories.py
    - frontend/src/components/onboarding/extraction-progress.tsx
  modified:
    - backend/app/schemas/__init__.py
    - backend/app/api/v1/router.py
    - frontend/src/hooks/use-scan-stream.ts
    - frontend/src/pages/onboarding-page.tsx
    - shared/api/openapi.json
    - shared/api/generated/sdk.gen.ts
    - shared/api/generated/types.gen.ts
    - shared/api/generated/index.ts
    - shared/api/generated/schemas.gen.ts
decisions:
  - "Memory list endpoint uses explicit column select + ExtractionRun join for agent_type (avoids N+1)"
  - "SSE close moved from scan_complete to extraction_completed since extraction is the final pipeline phase"
  - "Annotated[uuid.UUID, Query()] pattern satisfies ruff B008 (no mutable default args)"
metrics:
  duration: "5 min"
  completed: "2026-05-17T00:33:56Z"
  tasks_completed: 2
  tasks_total: 2
  files_created: 3
  files_modified: 8
---

# Phase 03 Plan 03: Memory API & Extraction Progress UI Summary

**One-liner:** GET /memories endpoint with session-scoped provenance (agent badge, evidence spans, confidence reasoning) and real-time extraction progress UI driven by 4 new SSE event handlers.

## Completed Tasks

| # | Task | Commit | Key Outcome |
|---|------|--------|-------------|
| 1 | Memory API DTOs + GET /memories endpoint | 99a5fc8 | EvidenceSpanRead/MemoryRead/MemoryDetailRead DTOs; list and detail endpoints with ExtractionRun join for agent_type; session ownership via Repository.session_id |
| 2 | SSE extraction events + ExtractionProgress component | 7c187be | 4 new event handlers in useScanStream; ExtractionProgress component showing agent statuses with memory counts; integrated below ScanCompletionSummary |

## Architecture

The Memory API closes the loop from extraction to user visibility:

1. **DTOs**: `EvidenceSpanRead` for individual source references, `MemoryRead` for list views (includes `agent_type` from ExtractionRun join), `MemoryDetailRead` for full provenance inspection (evidence spans, rationale, confidence reasoning).

2. **Endpoints**: `GET /api/v1/memories?scan_id=` with optional `confidence_level` and `memory_type` filters. `GET /api/v1/memories/{id}` returns full detail with JSONB payload extraction. Both enforce session ownership (T-03-09 mitigation).

3. **Frontend extraction progress**: The SSE hook now handles `extraction_started`, `agent_started`, `agent_completed`, and `extraction_completed` events. The stream closes after extraction (not after scan_complete) since extraction is the final pipeline phase.

4. **ExtractionProgress component**: Renders in the completion view below the scan summary, showing each agent's running/completed state with memory count badges. Uses design system tokens (surface-card, text-success, font-utility, brand-soft).

## Deviations from Plan

None - plan executed exactly as written.

## Verification Results

- `make typecheck-backend`: 0 errors
- `make lint-backend`: All checks passed
- `make typecheck-frontend`: 0 errors
- `make lint-frontend`: All checks passed
- `make test`: 42 backend tests passed, 16 frontend tests passed
- `grep -c "memories" backend/app/api/v1/router.py`: 2
- `grep -c "extraction_started|agent_started|..." frontend/src/hooks/use-scan-stream.ts`: 7
- `grep -c "ExtractionProgress" frontend/src/pages/onboarding-page.tsx`: 2

## Self-Check: PASSED
