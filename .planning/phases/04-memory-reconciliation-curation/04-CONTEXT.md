# Phase 4: Memory Reconciliation & Curation - Context

**Gathered:** 2026-05-17
**Status:** Ready for planning

<domain>
## Phase Boundary

Users can manage, clean up, search, and curate their extracted memories through inline actions, bulk operations, and full-text search. This phase builds the mutation API, deduplication/reconciliation pipeline, full-text search infrastructure, and the frontend curation interface on top of the read-only memory model established in Phase 3.

</domain>

<decisions>
## Implementation Decisions

### Curation Action API Design
- **D-01:** Mutation endpoints use action-based POST `/memories/{id}/actions` with an action discriminator in the request body. Stateful transitions (dismiss, flag, confirm, supersede, edit, merge) route through a single endpoint with typed action payloads. Easier to extend than separate endpoints per action.
- **D-02:** Two new memory statuses added: FLAGGED and CONFIRMED, joining existing CANDIDATE, ACTIVE, DISMISSED. FLAGGED marks memories needing team attention. CONFIRMED marks user-verified memories (stronger trust signal than ACTIVE).
- **D-03:** Supersession uses a `superseded_by` FK column on the Memory model. When a memory is superseded, it links to its replacement, creating clear lineage. Status changes to DISMISSED with supersession metadata in payload.
- **D-04:** Edit mutates the memory in place with an `edited_at` timestamp. No version history at demo scale. The original extraction provenance (agent, run, evidence spans) is preserved alongside the user edit.

### Deduplication & Reconciliation
- **D-05:** Reconciliation runs as a post-extraction batch step after all agents complete, before activation. Consistent with Phase 3 "AI proposes, deterministic system commits" principle. Runs within the existing extraction pipeline flow.
- **D-06:** Overlapping memory detection uses normalized title+summary trigram similarity via pg_trgm (threshold ~0.6), extending beyond the existing content-hash exact-match dedup. PostgreSQL-native, no external services.
- **D-07:** Auto-merge collapses duplicates into the highest-confidence winner, accumulating source references from both, marking the loser as DISMISSED with merge metadata. Satisfies MEM-02 automated deduplication.
- **D-08:** Users can "unmerge" to restore a dismissed-by-merge memory back to ACTIVE status. Satisfies MEM-03 "review and override individual merge decisions."

### Full-Text Search
- **D-09:** Searchable fields: title, summary, confidence_reasoning, plus evidence_span snippets extracted from JSONB. Covers MEM-05 requirement for searching titles, summaries, rationale, paths, source titles.
- **D-10:** GIN index on pg_trgm over a generated `search_vector` column (concatenated searchable text). Single composite index for fast trigram matching.
- **D-11:** Search results ranked by trigram similarity score combined with confidence level weighting (High memories rank higher on ties). Provides meaningful ordering without complex ranking infrastructure.
- **D-12:** Filters narrow the candidate set first, then search applies within filtered results. Standard faceted search pattern.

### Frontend Curation UX
- **D-13:** Memory list uses card layout with `.surface-card` design system pattern. Inline action buttons (dismiss, flag, confirm) visible on hover/focus for quick single-memory curation.
- **D-14:** Bulk selection via checkbox per card with a sticky toolbar that appears when 1+ memories are selected. Toolbar shows selection count and available batch actions.
- **D-15:** Persistent search bar at top of memory list with real-time filter-as-you-type (debounced 300ms). Consistent with MEM-05 "user can search memories by full text."
- **D-16:** Merge confirmation shows both memories side-by-side inline with "Confirm merge" / "Keep separate" buttons. Lightweight, no modal disruption.

### Claude's Discretion
- Exact trigram similarity threshold tuning around ~0.6 baseline
- Search vector column update trigger strategy (on write vs materialized)
- Card action button iconography and hover animation timing
- Bulk toolbar action grouping and keyboard shortcuts
- Merge preview layout details (horizontal vs vertical split)

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `backend/app/db/models/memory.py` - Memory ORM with MemoryType, MemoryStatus, ConfidenceLevel enums, JSONB payload, content_hash unique constraint
- `backend/app/schemas/memory.py` - MemoryRead (list), MemoryDetailRead (detail+provenance), EvidenceSpanRead DTOs
- `backend/app/api/v1/memories.py` - GET /memories (list with filters) and GET /memories/{id} (detail). Session-scoped access via `_assert_scan_ownership()`
- `backend/app/extraction/merger.py` - `compute_memory_hash()` hashing memory_type+title+summary for exact dedup
- `backend/app/services/scan_service.py` - Scan execution with SSE events, async task pattern
- `frontend/src/components/onboarding/extraction-progress.tsx` - Agent memory counts during extraction (basis for curation transition)
- `frontend/src/lib/query-client.ts` - TanStack Query v5 setup with MutationCache error handler, ready for optimistic updates

### Established Patterns
- JSONB payload for flexible content (SourceArtifact, Memory)
- StrEnum for status fields with explicit transitions
- Action-based POST aligns with how scan creation works (POST /scans)
- Session-scoped access via parity_session cookie (no user accounts)
- TanStack Query useMutation for async operations (scan creation pattern)
- Design system: `.surface-card`, `.btn-primary`, `.chip`, semantic color tokens

### Integration Points
- New action endpoint extends existing `/api/v1/memories` router
- New bulk endpoint at `/api/v1/memories/bulk-actions`
- pg_trgm extension requires new Alembic migration
- search_vector column added to Memory model with GIN index
- Reconciliation step plugs into extraction pipeline after merge, before activation
- Frontend memory curation page added to router, linked from extraction completion flow
- New memory list/curation components in `frontend/src/components/memories/`

</code_context>

<specifics>
## Specific Ideas

- Reconciliation should reuse the existing `compute_memory_hash` as a first-pass exact check, then fall through to trigram similarity for fuzzy matches
- The bulk actions toolbar should support keyboard shortcut (e.g., Ctrl/Cmd+A for select all visible)
- Search should highlight matching text segments in results using pg_trgm's similarity info
- Memory cards should show confidence as a colored chip (design system `.chip` with semantic colors: `text-success` for High, `text-warning` for Medium, `text-danger` for Low)

</specifics>

<deferred>
## Deferred Ideas

None - discussion stayed within phase scope.

</deferred>
