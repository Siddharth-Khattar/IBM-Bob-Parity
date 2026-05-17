---
phase: 03-extraction-pipeline
plan: 01
subsystem: extraction-pipeline
tags: [orm, llm, agents, structured-output, chunking]
dependency_graph:
  requires: [02-03]
  provides: [extraction-models, llm-adapter, decision-agent]
  affects: [03-02, 03-03]
tech_stack:
  added: [openai>=1.50.0, tiktoken>=0.13.0]
  patterns: [protocol-based-adapter, abc-agent-hierarchy, token-budgeted-chunking]
key_files:
  created:
    - backend/app/db/models/memory.py
    - backend/app/db/models/extraction_run.py
    - backend/app/extraction/__init__.py
    - backend/app/extraction/schemas.py
    - backend/app/extraction/llm/__init__.py
    - backend/app/extraction/llm/protocol.py
    - backend/app/extraction/llm/openai_provider.py
    - backend/app/extraction/llm/factory.py
    - backend/app/extraction/chunker.py
    - backend/app/extraction/agents/__init__.py
    - backend/app/extraction/agents/base.py
    - backend/app/extraction/agents/decision.py
    - backend/app/db/migrations/versions/a3f7c8e12b45_phase3_extraction.py
  modified:
    - backend/app/db/models/__init__.py
    - backend/app/config.py
    - backend/pyproject.toml
    - backend/uv.lock
decisions:
  - "LLMProvider as Protocol (not ABC) allows structural subtyping for provider adapters"
  - "ExtractionRefusalError as dedicated exception type separates safety refusals from transport errors"
  - "Greedy packing algorithm for chunking prioritizes simplicity over optimal bin-packing"
  - "TYPE_CHECKING guard in chunker/agents avoids circular imports between models and extraction"
metrics:
  duration: "6 min"
  completed: "2026-05-17T00:00:00Z"
  tasks_completed: 3
  tasks_total: 3
  files_created: 13
  files_modified: 4
---

# Phase 03 Plan 01: Extraction Pipeline Foundation Summary

**One-liner:** Memory/ExtractionRun ORM models with Alembic migration, Protocol-based LLM adapter with OpenAI structured outputs, token-budgeted chunking, and a DecisionAgent specialist.

## Completed Tasks

| # | Task | Commit | Key Outcome |
|---|------|--------|-------------|
| 1 | ORM models, migration, LLM settings | f4b69f4 | Memory + ExtractionRun tables with enums, JSONB, indexes; LLM config in Settings |
| 2 | LLM provider protocol, OpenAI impl, schemas, chunker | 4f7d128 | Protocol adapter layer, structured output Pydantic schemas, token-budget chunking |
| 3 | BaseExtractionAgent ABC and DecisionAgent | c89d49d | Error-resilient base class with token tracking; tuned Decision specialist agent |

## Architecture

The extraction pipeline foundation establishes a clean vertical slice:

1. **Data layer**: Memory and ExtractionRun ORM models persisted via PostgreSQL with proper FK ordering (extraction_runs before memories). Content-hash uniqueness prevents duplicate memories.

2. **LLM adapter**: A `LLMProvider` Protocol defines `extract()` (returns typed Pydantic models) and `count_tokens()`. The OpenAI implementation uses `beta.chat.completions.parse()` for guaranteed schema compliance.

3. **Chunking**: Greedy token-budget packing groups artifacts into chunks under 7500 tokens, leaving headroom for system prompt and response within GPT-4o's context window.

4. **Agent hierarchy**: `BaseExtractionAgent` ABC handles chunking, serialization, error resilience (catches refusals and exceptions per-chunk), and token tracking. `DecisionAgent` provides a tuned system prompt with confidence scoring rules.

## Deviations from Plan

None - plan executed exactly as written.

## Verification Results

- `make typecheck-backend`: 0 errors
- `make lint-backend`: All checks passed
- `make test`: 42 backend tests passed, 16 frontend tests passed
- All import statements verified clean

## Self-Check: PASSED
