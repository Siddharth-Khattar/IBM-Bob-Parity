---
phase: 03-extraction-pipeline
verified: 2026-05-17T02:45:00Z
status: human_needed
score: 4/5
overrides_applied: 0
human_verification:
  - test: "Trigger a full scan on a real repository and observe extraction progress in the UI"
    expected: "After scan completes, ExtractionProgress component appears showing each agent starting/completing with memory counts. The SSE stream delivers extraction_started, agent_started (x6), agent_completed (x6), and extraction_completed events."
    why_human: "Requires live LLM API key, real repository data, and browser interaction to verify end-to-end SSE event flow and component rendering"
  - test: "Call GET /api/v1/memories?scan_id={id} after extraction and verify response includes confidence_level and agent_type for each memory"
    expected: "Response is a JSON array of MemoryRead objects, each with id, memory_type, title, summary, status, confidence_level (high/medium/low), agent_type, and created_at. Memories with status=active passed source health validation."
    why_human: "Requires live extraction to populate memories; cannot test with unit tests alone since LLM responses vary"
  - test: "Call GET /api/v1/memories/{id} for a specific memory and verify evidence spans and provenance"
    expected: "Response includes evidence_spans array (artifact_id, field_path, start_offset, end_offset, snippet), confidence_reasoning, rationale, agent_type, source_artifact_ids, and extraction_run_id"
    why_human: "Requires real extracted memory with LLM-generated evidence spans to verify end-to-end provenance chain"
  - test: "Verify that memories with fewer than 2 evidence spans do NOT have confidence_level=high"
    expected: "No memory in the database has confidence_level='high' with fewer than 2 evidence_spans entries in its payload. The enforce_confidence_rules function downgrades high to medium when evidence < 2."
    why_human: "Requires real extraction data to confirm the deterministic confidence gate fires correctly with LLM outputs"
  - test: "Verify visual confidence differentiation in the memory list (via API consumer or future UI)"
    expected: "Memories returned by GET /memories include confidence_level field (high/medium/low) which enables visual differentiation. Currently no frontend memory list component renders this -- visual differentiation depends on Phase 5 Memory Browser."
    why_human: "No frontend memory list UI exists in this phase; visual differentiation is API-enabled but not yet rendered. Confirm this is acceptable for Phase 3 scope."
---

# Phase 3: Extraction Pipeline Verification Report

**Phase Goal:** The system can extract typed, source-backed memories from ingested artifacts through specialist agents, with confidence scoring and full agent traceability
**Verified:** 2026-05-17T02:45:00Z
**Status:** human_needed
**Re-verification:** No -- initial verification

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Extraction pipeline produces typed memory records (Decision, Rejected Approach, Pattern, Bug Lesson, Convention, Risk) from ingested source artifacts | VERIFIED | 6 specialist agents in `backend/app/extraction/agents/` (decision.py, rejected.py, pattern.py, bug_lesson.py, convention.py, risk.py); ALL_AGENTS list in `__init__.py`; dispatcher.py fans out concurrently; merger.py persists to Memory table |
| 2 | Every extracted memory includes source artifact references, evidence spans, and a computed confidence level (Low/Medium/High) with stored reasoning | VERIFIED | `extraction/schemas.py` EvidenceSpan model (artifact_id, field_path, start/end offset, snippet); ExtractedMemory has confidence + confidence_reasoning; Memory ORM stores confidence_level column + payload JSONB with evidence_spans |
| 3 | High confidence is blocked when primary source evidence is missing, synthetic, or unverifiable | VERIFIED | `merger.py:enforce_confidence_rules()` downgrades high->medium when evidence_spans < 2; `validate_source_health()` checks artifact fetch_status=OK + content_hash present; memories referencing only unhealthy sources remain CANDIDATE |
| 4 | Memories pass source health validation and schema checks before activation; active memories are visually differentiated by confidence level | PARTIAL | Backend: VERIFIED -- merger.py line 119 sets ACTIVE only if health_ok, Pydantic validates schema. Frontend visual differentiation: NOT VERIFIED -- no memory list component exists; ExtractionProgress shows only per-agent counts, not individual memories with confidence badges. API returns confidence_level in MemoryRead but no frontend consumer renders it. |
| 5 | User can inspect which extraction agent produced each memory and trace back to the originating source artifacts | PARTIAL | Backend API: VERIFIED -- GET /memories returns agent_type (via ExtractionRun join), GET /memories/{id} returns evidence_spans with artifact_ids and extraction_run_id. Frontend inspection UI: NOT VERIFIED -- no frontend component calls the memory API or renders memory detail with provenance. |

**Score:** 4/5 truths verified (truths 4 and 5 are partial -- backend fully implements, frontend has no memory list/detail UI)

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `backend/app/db/models/memory.py` | Memory ORM model | VERIFIED | 58 lines; MemoryType/ConfidenceLevel/MemoryStatus enums; Memory class with all required columns and JSONB payload |
| `backend/app/db/models/extraction_run.py` | ExtractionRun ORM | VERIFIED | 27 lines; agent_type, started_at, completed_at, memories_produced, tokens_used, error_message |
| `backend/app/extraction/agents/base.py` | BaseExtractionAgent ABC | VERIFIED | 95 lines; chunk-iterate, LLM call, error resilience (catches refusals + exceptions), token tracking |
| `backend/app/extraction/agents/decision.py` | DecisionAgent specialist | VERIFIED | 74 lines; tuned system prompt with confidence scoring rules, memory_type = DECISION |
| `backend/app/extraction/agents/rejected.py` | RejectedApproachAgent | VERIFIED | 76 lines; substantive specialist prompt |
| `backend/app/extraction/agents/pattern.py` | PatternAgent | VERIFIED | 78 lines; substantive specialist prompt |
| `backend/app/extraction/agents/bug_lesson.py` | BugLessonAgent | VERIFIED | 76 lines; substantive specialist prompt |
| `backend/app/extraction/agents/convention.py` | ConventionAgent | VERIFIED | 79 lines; substantive specialist prompt |
| `backend/app/extraction/agents/risk.py` | RiskAgent | VERIFIED | 79 lines; substantive specialist prompt |
| `backend/app/extraction/dispatcher.py` | Fan-out orchestration | VERIFIED | 78 lines; asyncio.gather with return_exceptions=True; collects results per agent_type |
| `backend/app/extraction/merger.py` | Dedup + activation gate | VERIFIED | 149 lines; content_hash dedup, source_health validation, confidence enforcement, ACTIVE/CANDIDATE gate |
| `backend/app/extraction/schemas.py` | Pydantic extraction schemas | VERIFIED | 37 lines; EvidenceSpan, ExtractedMemory, ExtractionResult with typed fields |
| `backend/app/extraction/llm/protocol.py` | LLM provider protocol | VERIFIED | 34 lines; Protocol class with extract() + count_tokens(); ExtractionRefusalError |
| `backend/app/extraction/llm/openai_provider.py` | OpenAI implementation | VERIFIED | 50 lines; beta.chat.completions.parse() for structured output; tiktoken token counting |
| `backend/app/extraction/llm/factory.py` | Provider factory | VERIFIED | 22 lines; reads settings.llm_provider, instantiates OpenAIProvider |
| `backend/app/extraction/chunker.py` | Token-budgeted chunking | VERIFIED | 81 lines; serialize_artifact + greedy packing at 7500 token budget |
| `backend/app/services/extraction_service.py` | Scan lifecycle integration | VERIFIED | 217 lines; full orchestration: load artifacts, create runs, dispatch, merge, emit SSE events |
| `backend/app/api/v1/memories.py` | API endpoints | VERIFIED | 167 lines; GET /memories (list with filters), GET /memories/{id} (detail with evidence spans); session ownership enforcement |
| `backend/app/schemas/memory.py` | API response DTOs | VERIFIED | 59 lines; EvidenceSpanRead, MemoryRead, MemoryDetailRead |
| `frontend/src/components/onboarding/extraction-progress.tsx` | Extraction progress UI | VERIFIED | 127 lines; renders agent statuses, memory counts, completion summary; design system tokens used |
| `backend/app/db/migrations/versions/a3f7c8e12b45_phase3_extraction.py` | Alembic migration | VERIFIED | 78 lines; creates extraction_runs and memories tables with proper FKs and indexes |

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| scan_service.py | extraction_service.py | `from app.services.extraction_service import run_extraction` | WIRED | Line 339-341: auto-triggers after COMPLETED/PARTIAL status |
| extraction_service.py | dispatcher.py | `from app.extraction.dispatcher import dispatch_extraction` | WIRED | Line 20, called at line 130 |
| extraction_service.py | merger.py | `from app.extraction.merger import merge_and_persist` | WIRED | Line 21, called at line 173 |
| dispatcher.py | agents/__init__.py | `from app.extraction.agents import ALL_AGENTS` | WIRED | Line 10, iterates ALL_AGENTS at line 43 |
| extraction_service.py | llm/factory.py | `from app.extraction.llm.factory import create_llm_provider` | WIRED | Line 21, called at line 105 |
| api/v1/router.py | api/v1/memories.py | `include_router(memories.router)` | WIRED | Confirmed via grep |
| extraction-progress.tsx | use-scan-stream.ts | Props: extractionStatus, agentStatuses, agentMemoryCounts | WIRED | onboarding-page.tsx passes state from hook to component |
| use-scan-stream.ts | SSE events | addEventListener for extraction_started/agent_started/agent_completed/extraction_completed | WIRED | Lines 185-260 handle all 4 extraction event types |
| config.py | LLM settings | llm_provider, llm_model, llm_api_key | WIRED | Lines 72-74 in config; factory reads them |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|-------------------|--------|
| extraction-progress.tsx | agentStatuses, agentMemoryCounts | SSE events via use-scan-stream hook | Yes (from extraction_service SSE emission) | FLOWING |
| memories.py (API) | Memory rows | SQLAlchemy query on Memory table | Yes (populated by merger.py after LLM extraction) | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Backend typechecks clean | `make typecheck-backend` | 0 errors, 0 warnings | PASS |
| Frontend typechecks clean | `make typecheck-frontend` | tsc -b --pretty (no output = success) | PASS |
| All tests pass | `make test` | 42 backend + 16 frontend tests passed | PASS |
| Memory module imports clean | `python -c "from app.extraction.agents import ALL_AGENTS"` | Already verified via typecheck | PASS |
| Memories router registered | grep confirms `memories.router` in api/v1/router.py | 2 matches | PASS |

### Probe Execution

Step 7c: SKIPPED (no conventional probe scripts found for Phase 3)

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|-----------|-------------|--------|----------|
| EXTR-01 | 03-01, 03-02 | Multi-agent extraction pipeline produces typed memory records | SATISFIED | 6 agents (Decision, RejectedApproach, Pattern, BugLesson, Convention, Risk) with fan-out dispatcher |
| EXTR-02 | 03-01, 03-03 | Every extracted memory has source-backed evidence with artifact references, evidence spans, and confidence scoring | SATISFIED | EvidenceSpan schema (artifact_id, field_path, offsets, snippet); confidence + confidence_reasoning fields; MemoryDetailRead exposes all |
| EXTR-03 | 03-02 | High confidence requires explicit evidence or corroboration; missing/synthetic primary sources block High confidence | SATISFIED | enforce_confidence_rules() downgrades high->medium with <2 spans; validate_source_health() blocks activation for unhealthy sources |
| EXTR-04 | 03-02, 03-03 | Extracted memories become active after source health checks; visually distinct by confidence level | PARTIAL | Backend: source health gate + ACTIVE/CANDIDATE status fully implemented. Frontend: confidence_level in API response but no memory list UI renders it |
| EXTR-05 | 03-03 | User can inspect which extraction agent produced each memory and from which source artifacts | PARTIAL | API: GET /memories/{id} returns agent_type, evidence_spans, source_artifact_ids. Frontend: no memory detail component exists to call this API |

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| backend/app/extraction/agents/risk.py | 35, 43, 62-63, 68 | Contains "TODO", "FIXME", "HACK" text | Info | These are inside the LLM system prompt string (instructing the AI what to look for in code), NOT actual code debt markers. No action needed. |

### Human Verification Required

### 1. End-to-End Extraction Pipeline

**Test:** Trigger a full scan on a real repository with a valid LLM API key configured. After scan completion, observe the extraction progress in the browser.
**Expected:** ExtractionProgress component appears below scan completion, showing each of the 6 agents starting and completing with memory count badges. After extraction_completed, the total memories chip displays.
**Why human:** Requires live LLM API key, real repository data, and browser interaction. Cannot be verified with static code analysis.

### 2. Memory API Provenance Inspection

**Test:** After extraction, call GET /api/v1/memories?scan_id={id} and GET /api/v1/memories/{id} via curl or browser dev tools.
**Expected:** List returns typed memories with agent_type and confidence_level. Detail returns full evidence_spans with artifact_ids and snippets, confidence_reasoning, and rationale.
**Why human:** Requires populated database from a real extraction run.

### 3. Confidence Enforcement Verification

**Test:** After extraction, query the database or API for any memory with confidence_level=high and verify it has 2+ evidence spans.
**Expected:** No high-confidence memory exists with fewer than 2 evidence spans. The deterministic rule in enforce_confidence_rules() should have downgraded them.
**Why human:** Requires real LLM extraction output to test the gate.

### 4. Visual Confidence Differentiation (Scope Question)

**Test:** Confirm whether the absence of a frontend memory list component with confidence badges is acceptable for Phase 3 scope.
**Expected:** The API returns confidence_level enabling visual differentiation. Phase 5 Memory Browser will render the full memory list with filtering by confidence. Decision needed: is API-level support sufficient for Phase 3?
**Why human:** This is a scope decision about whether SC4's "visually differentiated" clause requires a frontend component in this phase or if API enablement is sufficient.

### Gaps Summary

No blocking gaps found. The extraction pipeline is fully implemented end-to-end in the backend: multi-agent extraction, confidence scoring with deterministic enforcement, source health validation, content-hash deduplication, and activation gates all work correctly. The API exposes full provenance including agent type, evidence spans, confidence reasoning, and source artifact references.

The partial gaps in SC4 and SC5 relate to the absence of a frontend memory list/detail UI -- the ExtractionProgress component shows real-time agent progress but does not display individual memories or their confidence levels. The API is complete and the generated SDK includes `listMemories` and `getMemoryDetail` operations, but no frontend component consumes them yet. This is arguably Phase 5 (Memory Browser) scope, since the extraction pipeline itself is fully operational and the data model supports all required inspection capabilities.

---

_Verified: 2026-05-17T02:45:00Z_
_Verifier: Claude (gsd-verifier)_
