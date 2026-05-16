# Phase 3: Extraction Pipeline - Context

**Gathered:** 2026-05-17
**Status:** Ready for planning

<domain>
## Phase Boundary

The system can extract typed, source-backed memories from ingested artifacts through specialist agents, with confidence scoring and full agent traceability. This phase builds the multi-agent extraction pipeline that transforms raw SourceArtifact records into structured Memory records with provenance, confidence, and activation gates.

</domain>

<decisions>
## Implementation Decisions

### Extraction Agent Architecture
- **D-01:** One extraction agent per memory type. Each specialist agent (DecisionAgent, PatternAgent, BugLessonAgent, etc.) has tuned prompts for its specific memory type and runs independently against all relevant artifacts.
- **D-02:** Fan-out dispatcher orchestration. A coordinator batches artifacts by source type, fans out to all specialist agents concurrently via asyncio, collects results into a deterministic merge step.
- **D-03:** In-process async tasks for extraction execution. Same pattern as Phase 2 scan execution (asyncio tasks in FastAPI process). No external workers needed at demo scale.
- **D-04:** Content-hash deduplication at merge. After all agents complete, a deterministic merge step deduplicates memories by content hash before persisting to the database.

### Memory Data Model & Confidence
- **D-05:** Relational columns + JSONB payload for the Memory table. Typed columns for id, type, title, summary, status, confidence_level, agent_type, repository_id, scan_id, extraction_run_id, created_at. JSONB payload for evidence_spans, rationale, scope, trigger_conditions (consistent with Phase 1 D-16 artifact pattern).
- **D-06:** Rule-based confidence scoring by agent. Each agent assigns confidence based on deterministic rules: High requires 2+ corroborating sources or explicit evidence, Medium requires 1 clear source, Low for inferred/indirect signals. Stored as enum column + reasoning text field.
- **D-07:** Core 6 memory types initially: Decision, Rejected Approach, Pattern, Bug Lesson, Convention, Risk. Additional types from EXTR-01 (Anti-Pattern, Review Rule, Architecture Constraint, Pipeline Lesson, Ownership Note) modeled as subtypes of the core 6.
- **D-08:** Deterministic pre-activation gate for source health validation. Each memory must reference at least one valid SourceArtifact with fetch_status="ok" and matching content_hash. Failed validation blocks activation. Consistent with "AI proposes, deterministic system commits" principle.

### LLM Integration Pattern
- **D-09:** Configurable multi-provider LLM adapter from day one, defaulting to GPT-4o for MVP. Abstract LLM calls behind a provider interface so Claude, GPT-4o, or other models can be swapped via settings without changing extraction agent internals.
- **D-10:** System prompt per agent type + structured tool_use/function-call output. Each specialist agent has a tuned system prompt defining its memory type, what to look for, and confidence rules. Output via structured schema ensures typed responses without parsing fragility.
- **D-11:** Artifacts grouped by source type and chunked by token budget. PRs batched together (title + body + top comments), commits batched together. Each chunk stays under ~8K tokens. One LLM call per chunk per agent.
- **D-12:** Single-pass extraction per agent at demo scale. With ~80-120 meaningful artifacts post-filtering, each agent makes ~5-15 API calls total. Simple async gather with error-skip. No caching or retry budget needed.

### Agent Traceability & Provenance
- **D-13:** Extraction run record per agent. Each agent execution creates an extraction_run row (agent_type, scan_id, started_at, completed_at, memories_produced, tokens_used). Each Memory FK references its extraction_run_id.
- **D-14:** Memory detail panel shows agent badge + source chain. Clicking a memory displays: agent type badge, extraction timestamp, linked source artifacts (clickable to view original), and confidence reasoning. No separate "agent explorer" needed yet.
- **D-15:** Evidence spans as character offsets with denormalized snippets. Each memory stores an array of {artifact_id, field_path, start_offset, end_offset, snippet} objects in JSONB. The snippet enables display without re-fetching the full artifact.
- **D-16:** SSE events extend Phase 2 pattern for extraction lifecycle. Extraction emits events on the same SSE stream: "extraction_started", "agent_started(type)", "agent_completed(type, count)", "extraction_completed(total_memories)". Frontend shows extraction progress below artifact fetching.

### Claude's Discretion
- Internal agent prompt engineering and few-shot example selection
- Exact token budget thresholds per chunk (within ~8K guidance)
- Memory title/summary generation formatting
- Subtype mapping rules for the 5 additional memory types to core 6

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `backend/app/db/models/source_artifact.py` — SourceArtifact model with JSONB payload, content_hash, fetch_status. Direct input to extraction pipeline.
- `backend/app/db/models/scan.py` — Scan model with status tracking, repository FK. Extraction runs are scan-scoped.
- `backend/app/services/scan_service.py` — Scan execution service with SSE event emission pattern. Extraction can follow same async pattern.
- `backend/app/db/models/scan_event.py` — SSE event persistence. Extraction events extend this same table/pattern.
- `backend/app/db/base.py` — SQLAlchemy declarative base with naming convention.
- `backend/app/db/session.py` — Async session lifecycle (commit/rollback contract).

### Established Patterns
- JSONB payload for varying content shapes (SourceArtifact.payload, Scan.source_types as JSON)
- UUID primary keys throughout
- StrEnum for status fields (ScanStatus, FetchStatus)
- Async SQLAlchemy with explicit session dependency injection
- SSE streaming via StreamingResponse with manual formatting
- Services layer between routes and models

### Integration Points
- Extraction triggers after scan completion (scan status becomes "completed" or "partial")
- New Memory model joins existing models via repository_id and scan_id FKs
- SSE events emitted through the existing scan event stream endpoint
- New API endpoints under `/api/v1/` for memory retrieval and provenance inspection
- New Alembic migration for memory and extraction_run tables

</code_context>

<specifics>
## Specific Ideas

- LLM provider adapter should be a simple protocol/ABC with `extract(prompt, schema) -> structured_output` signature, configured via backend settings (APP_LLM_PROVIDER, APP_LLM_MODEL, APP_LLM_API_KEY)
- Memory types modeled as a StrEnum with the core 6, subtypes stored as a separate field
- The fan-out dispatcher should respect the existing "one active scan at a time" constraint from Phase 2 D-18 — extraction is part of the scan lifecycle, not a separate operation
- Evidence span snippets should be short (~200 chars) to keep JSONB payloads reasonable

</specifics>

<deferred>
## Deferred Ideas

- Full agent orchestration DAG visualization (Phase 5 scope)
- Memory editing and manual curation (Phase 4 scope)
- Semantic search via pgvector embeddings (Phase 6 scope)
- Multi-repository memory correlation (out of scope per PROJECT.md)

</deferred>
