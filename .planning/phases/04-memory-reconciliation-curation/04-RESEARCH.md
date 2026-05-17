# Phase 4: Memory Reconciliation & Curation - Research

**Researched:** 2026-05-17
**Domain:** Full-text search (pg_trgm), state machine mutation API, batch operations, optimistic UI
**Confidence:** HIGH

## Summary

Phase 4 builds the curation layer atop the read-only memory model from Phase 3. It requires three backend capabilities (action-based mutations, batch operations, pg_trgm search) and one frontend capability (memory curation UX with optimistic updates). The core technical challenge is integrating PostgreSQL-specific pg_trgm for similarity search while maintaining SQLite test compatibility, since all backend tests currently run against aiosqlite.

The recommended approach uses a search abstraction layer: pg_trgm with GIN indexes in production, LIKE-based fallback in tests. The `search_vector` generated column works on both backends (SQLAlchemy `Computed` supports SQLite 3.31+), but the similarity scoring and `%` operator are PostgreSQL-exclusive. The reconciliation step (fuzzy dedup) plugs into the existing extraction pipeline between `merge_and_persist` and the final `extraction_completed` event.

**Primary recommendation:** Layer search behind a repository pattern that switches between pg_trgm similarity queries (production) and LIKE substring matching (test), keeping the ORM model shared. Use `Computed(persisted=True)` for the search_vector column so both PostgreSQL and SQLite generate the column at write time.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** Mutation endpoints use action-based POST `/memories/{id}/actions` with an action discriminator in the request body. Stateful transitions (dismiss, flag, confirm, supersede, edit, merge) route through a single endpoint with typed action payloads.
- **D-02:** Two new memory statuses added: FLAGGED and CONFIRMED, joining existing CANDIDATE, ACTIVE, DISMISSED.
- **D-03:** Supersession uses a `superseded_by` FK column on the Memory model. Status changes to DISMISSED with supersession metadata in payload.
- **D-04:** Edit mutates the memory in place with an `edited_at` timestamp. No version history. Original extraction provenance preserved.
- **D-05:** Reconciliation runs as a post-extraction batch step after all agents complete, before activation.
- **D-06:** Overlapping memory detection uses normalized title+summary trigram similarity via pg_trgm (threshold ~0.6).
- **D-07:** Auto-merge collapses duplicates into the highest-confidence winner, accumulating source references, marking the loser as DISMISSED with merge metadata.
- **D-08:** Users can "unmerge" to restore a dismissed-by-merge memory back to ACTIVE status.
- **D-09:** Searchable fields: title, summary, confidence_reasoning, plus evidence_span snippets from JSONB.
- **D-10:** GIN index on pg_trgm over a generated `search_vector` column.
- **D-11:** Search results ranked by trigram similarity score combined with confidence level weighting.
- **D-12:** Filters narrow the candidate set first, then search applies within filtered results.
- **D-13:** Memory list uses card layout with `.surface-card` design system pattern. Inline action buttons visible on hover/focus.
- **D-14:** Bulk selection via checkbox per card with a sticky toolbar.
- **D-15:** Persistent search bar with real-time filter-as-you-type (debounced 300ms).
- **D-16:** Merge confirmation shows both memories side-by-side inline.

### Claude's Discretion
- Exact trigram similarity threshold tuning around ~0.6 baseline
- Search vector column update trigger strategy (on write vs materialized)
- Card action button iconography and hover animation timing
- Bulk toolbar action grouping and keyboard shortcuts
- Merge preview layout details (horizontal vs vertical split)

### Deferred Ideas (OUT OF SCOPE)
None - discussion stayed within phase scope.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| MEM-01 | User can dismiss, edit, flag, merge, confirm, and supersede memories inline without a separate review queue | Action-based POST endpoint (D-01), state machine pattern, inline card actions (D-13) |
| MEM-02 | System automatically deduplicates and reconciles overlapping candidate memories using deterministic keys and semantic similarity | pg_trgm similarity (D-06), reconciliation pipeline step (D-05), auto-merge logic (D-07) |
| MEM-03 | User can confirm-all or let system auto-resolve deduplication, with ability to review and override individual merge decisions | Unmerge action (D-08), merge confirmation UI (D-16), bulk confirm action |
| MEM-04 | User can bulk select memories by type, scope, confidence range, source health, or status and apply batch actions | Bulk endpoint design, checkbox selection (D-14), sticky toolbar pattern |
| MEM-05 | User can search memories by full text across titles, summaries, rationale, paths, source titles, and participants | pg_trgm GIN index (D-10), search_vector column (D-09), ranked results (D-11) |
</phase_requirements>

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Memory state machine (actions) | API / Backend | -- | Business logic: status transitions, validation, authorization |
| Fuzzy dedup / reconciliation | API / Backend | Database | Algorithm runs in Python, similarity queries hit pg_trgm in DB |
| Full-text search | Database / Storage | API / Backend | pg_trgm GIN index + similarity scoring are DB-native; API composes query |
| Bulk operations | API / Backend | -- | Batch validation, partial success handling in service layer |
| Curation UI | Browser / Client | -- | Card layout, selection state, optimistic cache, search debounce |
| Optimistic mutations | Browser / Client | API / Backend | Client mutates cache; server confirms or rollback |

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| pg_trgm (PostgreSQL extension) | bundled with PG 18 | Trigram similarity, GIN indexes | [CITED: postgresql.org/docs/current/pgtrgm.html] Native PG, no external service |
| SQLAlchemy Computed | 2.0+ | Generated search_vector column | [CITED: docs.sqlalchemy.org/en/20/core/defaults.html] Supports both PG and SQLite |
| @tanstack/react-query | ^5.99.0 | Mutations with optimistic updates | Already in project; v5 optimistic update pattern is stable |
| Pydantic discriminated unions | 2.x | Action payload typing with `Literal` discriminator | Already in project; type-safe action routing |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| motion (framer-motion) | ^12.38.0 | Card reveal animations, toolbar transitions | Already in project; 280ms reveal per design system |
| lucide-react | existing | Action button icons (Check, Flag, X, Merge, Edit, ArrowUpRight) | Already in project |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| pg_trgm | pgvector (semantic) | pgvector is v2 (SRCH-01); pg_trgm is simpler and sufficient for v1 text search |
| Generated column | Trigger-updated column | Triggers are harder to test with SQLite; Computed is cross-dialect |
| Single action endpoint | Separate endpoints per action | Single endpoint is more extensible per D-01; fewer routes to register |

**Installation:**
No new packages needed. All dependencies already exist in the project.

## Package Legitimacy Audit

> No new packages are introduced in this phase. All libraries (pg_trgm, SQLAlchemy, TanStack Query, Pydantic, motion, lucide-react) are already present in the project dependencies. pg_trgm is a bundled PostgreSQL extension requiring only `CREATE EXTENSION IF NOT EXISTS pg_trgm`.

| Package | Registry | Age | Downloads | Source Repo | slopcheck | Disposition |
|---------|----------|-----|-----------|-------------|-----------|-------------|
| (none new) | -- | -- | -- | -- | -- | N/A |

**Packages removed due to slopcheck [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Architecture Patterns

### System Architecture Diagram

```
[Browser: Memory Curation Page]
    |
    | POST /api/v1/memories/{id}/actions     (single-memory mutation)
    | POST /api/v1/memories/bulk-actions      (batch operations)
    | GET  /api/v1/memories?search=...        (search with filters)
    |
    v
[FastAPI Router: memories.py]
    |
    |--- ActionDispatcher (discriminated union routing)
    |         |
    |         v
    |    [MemoryCurationService]
    |         |--- validate_transition(current_status, action)
    |         |--- apply_action(memory, action_payload)
    |         |--- reconcile_batch(scan_id)
    |         v
    |    [PostgreSQL: memories table]
    |         |--- search_vector (Computed, GIN-indexed)
    |         |--- superseded_by FK
    |         |--- pg_trgm similarity() queries
    |
    v
[Extraction Pipeline: extraction_service.py]
    |
    |--- merge_and_persist()  (existing Phase 3)
    |--- reconcile_fuzzy()    (NEW: Phase 4 - post-merge, pre-activation)
    |--- emit extraction_completed
```

### Recommended Project Structure
```
backend/app/
├── api/v1/memories.py          # Extended: actions endpoint, bulk endpoint, search params
├── schemas/memory.py           # Extended: action DTOs, bulk request/response
├── services/
│   └── memory_curation.py      # NEW: state machine, action dispatch, reconciliation
├── db/models/memory.py         # Extended: new statuses, superseded_by, search_vector, edited_at
├── db/migrations/versions/
│   └── xxxx_phase4_curation.py # NEW: pg_trgm, search_vector, superseded_by column
└── extraction/
    └── reconciler.py           # NEW: fuzzy dedup using pg_trgm similarity

frontend/src/
├── api/memories.ts             # NEW: memory action/bulk/search API adapters
├── pages/memories-page.tsx     # NEW: curation page with search + card list
├── hooks/use-memory-actions.ts # NEW: useMutation hooks with optimistic updates
└── components/memories/
    ├── memory-card.tsx         # NEW: card with inline actions
    ├── memory-list.tsx         # NEW: filterable, searchable card list
    ├── bulk-toolbar.tsx        # NEW: sticky toolbar for batch actions
    ├── merge-preview.tsx       # NEW: side-by-side merge confirmation
    └── search-bar.tsx          # NEW: debounced search input
```

### Pattern 1: Action-Based State Machine (Backend)

**What:** Single POST endpoint with discriminated union payload routing state transitions through a validated state machine.
**When to use:** Memory status mutations (dismiss, flag, confirm, supersede, edit, merge, unmerge).

```python
# Source: D-01 locked decision, FastAPI + Pydantic discriminated union pattern
from typing import Annotated, Literal, Union
from pydantic import BaseModel, Field

class DismissAction(BaseModel):
    action: Literal["dismiss"] = "dismiss"
    reason: str | None = None

class FlagAction(BaseModel):
    action: Literal["flag"] = "flag"
    reason: str

class ConfirmAction(BaseModel):
    action: Literal["confirm"] = "confirm"

class EditAction(BaseModel):
    action: Literal["edit"] = "edit"
    title: str | None = None
    summary: str | None = None

class SupersedeAction(BaseModel):
    action: Literal["supersede"] = "supersede"
    superseded_by_id: uuid.UUID

class MergeAction(BaseModel):
    action: Literal["merge"] = "merge"
    merge_into_id: uuid.UUID

class UnmergeAction(BaseModel):
    action: Literal["unmerge"] = "unmerge"

MemoryAction = Annotated[
    Union[DismissAction, FlagAction, ConfirmAction, EditAction, SupersedeAction, MergeAction, UnmergeAction],
    Field(discriminator="action"),
]

# Endpoint
@router.post("/{memory_id}/actions", response_model=MemoryRead)
async def perform_action(
    memory_id: uuid.UUID,
    body: MemoryAction,
    db: DbSession,
    browser_session: BrowserSessionDep,
) -> MemoryRead:
    ...
```

### Pattern 2: Bulk Operations with Partial Success

**What:** Batch endpoint accepting array of IDs + shared action, returning per-item results.
**When to use:** Bulk dismiss, flag, confirm actions from the sticky toolbar.

```python
# Source: REST bulk operation best practices [CITED: mscharhag.com/api-design/bulk-and-batch-operations]
class BulkActionRequest(BaseModel):
    memory_ids: list[uuid.UUID]
    action: MemoryAction

class BulkActionResult(BaseModel):
    memory_id: uuid.UUID
    success: bool
    error: str | None = None
    memory: MemoryRead | None = None

class BulkActionResponse(BaseModel):
    total: int
    succeeded: int
    failed: int
    results: list[BulkActionResult]

@router.post("/bulk-actions", response_model=BulkActionResponse)
async def bulk_actions(
    body: BulkActionRequest,
    db: DbSession,
    browser_session: BrowserSessionDep,
) -> BulkActionResponse:
    ...
```

### Pattern 3: Optimistic Update with Rollback (Frontend)

**What:** TanStack Query v5 mutation with `onMutate` for instant UI feedback.
**When to use:** Inline dismiss/flag/confirm actions where immediate visual feedback matters.

```typescript
// Source: [CITED: tanstack.com/query/latest/docs/framework/react/guides/optimistic-updates]
import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useMemoryAction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: performMemoryAction,
    onMutate: async ({ memoryId, action }, context) => {
      // Cancel in-flight memory list queries
      await context.client.cancelQueries({ queryKey: ["memories"] });

      // Snapshot for rollback
      const previousMemories = context.client.getQueryData(["memories"]);

      // Optimistically update the cache
      context.client.setQueryData(["memories"], (old: MemoryRead[]) =>
        old.map((m) =>
          m.id === memoryId ? { ...m, status: deriveStatus(action) } : m,
        ),
      );

      return { previousMemories };
    },
    onError: (_err, _vars, onMutateResult, context) => {
      // Rollback on failure
      context.client.setQueryData(["memories"], onMutateResult.previousMemories);
    },
    onSettled: (_data, _err, _vars, _onMutateResult, context) => {
      context.client.invalidateQueries({ queryKey: ["memories"] });
    },
  });
}
```

### Pattern 4: Search with pg_trgm (Backend)

**What:** Trigram similarity search with GIN index, falling back to LIKE for SQLite tests.
**When to use:** GET /memories endpoint with `search` query parameter.

```python
# Production: pg_trgm similarity query
from sqlalchemy import text, func

# Using raw SQL for pg_trgm (no SQLAlchemy operator built-in)
search_condition = text(
    "similarity(search_vector, :query) > :threshold"
).bindparams(query=search_term, threshold=0.3)

stmt = stmt.where(search_condition).order_by(
    text("similarity(search_vector, :query) DESC").bindparams(query=search_term)
)
```

### Pattern 5: Reconciliation Pipeline Integration

**What:** Fuzzy dedup step that runs after `merge_and_persist` in the extraction pipeline.
**When to use:** After extraction agents complete and exact-hash dedup has run.

```python
# Integration point in extraction_service.py
async def run_extraction(...):
    ...
    # Step 8: Merge, deduplicate (exact hash), and persist
    persisted = await merge_and_persist(...)
    await db.commit()

    # Step 8.5 (NEW): Fuzzy reconciliation via pg_trgm
    reconciled_count = await reconcile_fuzzy_duplicates(
        scan_id=scan_uuid,
        db=db,
        similarity_threshold=0.6,
    )
    await db.commit()

    # Step 9: Emit extraction_completed (existing)
    ...
```

### Anti-Patterns to Avoid
- **Hand-rolling fuzzy matching in Python:** pg_trgm runs in the database on indexed data; Python-side string comparison would be O(n^2) and orders of magnitude slower for even modest memory counts.
- **Using ORM bulk operations without batching:** SQLAlchemy's bulk_update_mappings can exhaust memory; process in chunks of 50-100 IDs.
- **Optimistic updates without rollback context:** Always capture `previousData` in `onMutate`; failing mutations without rollback leave the UI in an inconsistent state.
- **Generated column referencing mutable JSONB:** PostgreSQL disallows `GENERATED ALWAYS AS` expressions referencing non-immutable types. The search_vector must concatenate only the stable Text columns (title, summary, confidence_reasoning), not the JSONB payload directly. Evidence snippets from JSONB need a different approach (see Pitfall 2).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Trigram similarity | Custom Python n-gram comparator | `pg_trgm similarity()` with GIN index | DB-native, indexed, handles Unicode, battle-tested |
| State machine validation | Ad-hoc if/else transition checks | Explicit transition map dict | Prevents invalid transitions, self-documenting, testable |
| Debounced search | Manual setTimeout tracking | `useDeferredValue` or lodash.debounce | React 19 has built-in; avoids stale closure bugs |
| Bulk partial success response | Custom response shaping | Pydantic model with per-item results | Type-safe, serialization handled, consistent shape |
| Optimistic cache updates | Manual state management | TanStack Query onMutate/onError | Built-in rollback, query invalidation, deduplication |

**Key insight:** pg_trgm does the heavy lifting for both search (MEM-05) and reconciliation (MEM-02). Building either in application code would sacrifice index performance and create maintenance burden for Unicode normalization, threshold tuning, and ranking.

## Common Pitfalls

### Pitfall 1: pg_trgm Unavailable in SQLite Tests
**What goes wrong:** Tests fail because `similarity()`, `%` operator, and `gin_trgm_ops` don't exist in SQLite.
**Why it happens:** The project uses aiosqlite for all backend tests (conftest.py creates `sqlite+aiosqlite://` database).
**How to avoid:** Abstract search queries behind a repository/service function. In production, use pg_trgm queries. In tests, fall back to Python `LIKE '%term%'` or skip similarity scoring. The search abstraction can check `db.bind.dialect.name == "postgresql"` to branch.
**Warning signs:** ImportError or OperationalError mentioning "no such function: similarity" in test output.

### Pitfall 2: Generated Column Cannot Reference JSONB
**What goes wrong:** `Computed("title || ' ' || summary || ' ' || payload->>'evidence_spans'")` fails because `payload` is JSONB and the expression is not immutable.
**Why it happens:** PostgreSQL requires generated column expressions to be immutable. JSONB field access (`->>`) on a mutable column is not classified as immutable.
**How to avoid:** The `search_vector` Computed column concatenates only the stable `Text` columns: `title || ' ' || summary || ' ' || confidence_reasoning`. For evidence span text search, either: (a) extract snippet text into a separate Text column at write time, or (b) include snippets in the search_vector via a BEFORE INSERT/UPDATE trigger (not a generated column). Recommendation: option (a) is simpler since extraction already has the snippets as strings during merge.
**Warning signs:** `ProgrammingError: generation expression is not immutable`.

### Pitfall 3: Alembic Migration Ordering with CREATE EXTENSION
**What goes wrong:** Migration tries to create GIN index with `gin_trgm_ops` before `CREATE EXTENSION pg_trgm` runs, causing `operator class "gin_trgm_ops" does not exist`.
**Why it happens:** Extension creation and index creation in the same migration but wrong order, or extension was never created.
**How to avoid:** Put `op.execute(sa.text("CREATE EXTENSION IF NOT EXISTS pg_trgm"))` as the FIRST statement in the upgrade. Use `IF NOT EXISTS` for idempotency.
**Warning signs:** Migration fails on fresh database but works on existing one where extension was manually created.

### Pitfall 4: Optimistic Update Key Mismatch
**What goes wrong:** Optimistic update modifies the wrong query cache entry, or invalidation misses the active query.
**Why it happens:** Query keys include dynamic parameters (scan_id, filters) that aren't matched in the mutation's `cancelQueries`/`setQueryData` calls.
**How to avoid:** Use a query key factory pattern: `memoryKeys.list(scanId, filters)` and `memoryKeys.all` for broad invalidation. The `onSettled` handler should invalidate `memoryKeys.all` to catch all filtered variants.
**Warning signs:** UI shows stale data after mutation, or optimistic update applies to wrong list.

### Pitfall 5: State Transition Validation Gaps
**What goes wrong:** A memory in DISMISSED status gets "confirmed" or a CANDIDATE gets "unmerged" (semantically invalid).
**Why it happens:** No explicit transition guard; endpoint just sets the new status.
**How to avoid:** Define an explicit `VALID_TRANSITIONS` map and validate before applying. Example: `unmerge` is only valid from DISMISSED with `merge_metadata` in payload (indicating it was dismissed via merge, not manually).
**Warning signs:** Memories in impossible states; UI shows actions that produce server errors.

### Pitfall 6: Reconciliation Racing with Activation
**What goes wrong:** Memories get activated (ACTIVE status) before reconciliation runs, then reconciliation dismisses already-active memories, confusing users who saw them.
**Why it happens:** The existing `merge_and_persist` sets `status=ACTIVE` immediately after source health checks pass. If reconciliation runs after, it modifies user-visible memories.
**How to avoid:** Per D-05, reconciliation must run BEFORE activation. Modify `merge_and_persist` to set status=CANDIDATE initially, then run reconciliation, then activate survivors. This is the cleanest approach and matches the "AI proposes, deterministic system commits" principle.
**Warning signs:** Memories appear in the UI then disappear seconds later; user confusion.

## Code Examples

### Alembic Migration for pg_trgm and search_vector

```python
# Source: [CITED: postgresql.org/docs/current/pgtrgm.html] + project migration pattern
"""phase4_curation

Revision ID: b4e8f9a21c67
Revises: a3f7c8e12b45
"""
from alembic import op
import sqlalchemy as sa

def upgrade() -> None:
    # Enable pg_trgm extension (idempotent, must be first)
    op.execute(sa.text("CREATE EXTENSION IF NOT EXISTS pg_trgm"))

    # Add new columns to memories table
    op.add_column("memories", sa.Column("superseded_by", sa.UUID(), nullable=True))
    op.add_column("memories", sa.Column("edited_at", sa.DateTime(timezone=True), nullable=True))

    # Add search_vector generated column
    # Uses sa.Computed for cross-dialect support (PG stored, SQLite virtual)
    op.add_column(
        "memories",
        sa.Column(
            "search_vector",
            sa.Text(),
            sa.Computed("title || ' ' || summary || ' ' || confidence_reasoning", persisted=True),
            nullable=True,
        ),
    )

    # GIN index for trigram search (PostgreSQL only - wrapped in dialect check)
    op.create_index(
        "ix_memories_search_vector_trgm",
        "memories",
        ["search_vector"],
        postgresql_using="gin",
        postgresql_ops={"search_vector": "gin_trgm_ops"},
    )

    # FK for supersession lineage
    op.create_foreign_key(
        "fk_memories_superseded_by",
        "memories",
        "memories",
        ["superseded_by"],
        ["id"],
    )

def downgrade() -> None:
    op.drop_constraint("fk_memories_superseded_by", "memories", type_="foreignkey")
    op.drop_index("ix_memories_search_vector_trgm", table_name="memories")
    op.drop_column("memories", "search_vector")
    op.drop_column("memories", "edited_at")
    op.drop_column("memories", "superseded_by")
    op.execute(sa.text("DROP EXTENSION IF EXISTS pg_trgm"))
```

### State Machine Transition Map

```python
# Source: Domain modeling best practice [ASSUMED]
from app.db.models.memory import MemoryStatus

VALID_TRANSITIONS: dict[str, dict[str, str]] = {
    # action -> {from_status -> to_status}
    "dismiss": {
        MemoryStatus.ACTIVE: MemoryStatus.DISMISSED,
        MemoryStatus.CANDIDATE: MemoryStatus.DISMISSED,
        MemoryStatus.FLAGGED: MemoryStatus.DISMISSED,
        MemoryStatus.CONFIRMED: MemoryStatus.DISMISSED,
    },
    "flag": {
        MemoryStatus.ACTIVE: MemoryStatus.FLAGGED,
        MemoryStatus.CANDIDATE: MemoryStatus.FLAGGED,
        MemoryStatus.CONFIRMED: MemoryStatus.FLAGGED,
    },
    "confirm": {
        MemoryStatus.ACTIVE: MemoryStatus.CONFIRMED,
        MemoryStatus.CANDIDATE: MemoryStatus.CONFIRMED,
        MemoryStatus.FLAGGED: MemoryStatus.CONFIRMED,
    },
    "unmerge": {
        # Only valid from DISMISSED when merge_metadata is present
        MemoryStatus.DISMISSED: MemoryStatus.ACTIVE,
    },
    "supersede": {
        MemoryStatus.ACTIVE: MemoryStatus.DISMISSED,
        MemoryStatus.CONFIRMED: MemoryStatus.DISMISSED,
    },
}
```

### Reconciliation Query (pg_trgm similarity)

```python
# Source: [CITED: postgresql.org/docs/current/pgtrgm.html] similarity function
from sqlalchemy import text

async def find_similar_memories(
    db: AsyncSession,
    scan_id: uuid.UUID,
    threshold: float = 0.6,
) -> list[tuple[uuid.UUID, uuid.UUID, float]]:
    """Find pairs of memories with trigram similarity above threshold.

    Returns list of (memory_a_id, memory_b_id, similarity_score) tuples.
    Only compares memories within the same scan to bound the search space.
    """
    query = text("""
        SELECT m1.id, m2.id, similarity(m1.search_vector, m2.search_vector) AS score
        FROM memories m1
        JOIN memories m2 ON m1.id < m2.id
        WHERE m1.scan_id = :scan_id
          AND m2.scan_id = :scan_id
          AND m1.status = 'candidate'
          AND m2.status = 'candidate'
          AND similarity(m1.search_vector, m2.search_vector) > :threshold
        ORDER BY score DESC
    """)
    result = await db.execute(query, {"scan_id": scan_id, "threshold": threshold})
    return [(row[0], row[1], row[2]) for row in result.all()]
```

### Memory Card Component Structure

```typescript
// Source: Design system conventions [CITED: docs/DESIGN_SYSTEM.md]
// Card with inline actions, confidence chip, hover reveal
type MemoryCardProps = {
  memory: MemoryRead;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onAction: (id: string, action: MemoryActionType) => void;
};

// Uses: .surface-card, .chip, semantic color tokens
// Confidence colors: text-success (High), text-warning (Medium), text-danger (Low)
// Action buttons: 160ms hover transition, visible on hover/focus
// Checkbox: visible when bulk mode active OR on hover
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `set_limit()` / `show_limit()` for pg_trgm threshold | `SET pg_trgm.similarity_threshold` GUC parameter | PG 9.6+ | Use SET for session-level threshold control |
| Separate endpoints per action (PATCH, DELETE, etc.) | Action-based POST with discriminator | Adopted in D-01 | Single endpoint, easier to extend, cleaner audit trail |
| SQLAlchemy `column_property` for computed values | `Computed()` with `persisted=True` | SQLAlchemy 1.3.11+ | Real DB-generated columns, cross-dialect |
| TanStack Query v4 `onMutate` returning context | v5 `onMutate` with `context.client` access | TanStack Query 5.0 | Context object passed directly, cleaner API |

**Deprecated/outdated:**
- `show_limit()` / `set_limit()`: Deprecated pg_trgm functions; use GUC parameter `pg_trgm.similarity_threshold` instead
- TanStack Query v4 mutation syntax: v5 changes the `onMutate` signature to receive `(variables, context)` instead of just `(variables)`

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | SQLAlchemy `Computed(persisted=True)` works with `title \|\| ' ' \|\| summary` on both PG and SQLite | Architecture Patterns | Migration would fail on SQLite tests; need different DDL per dialect |
| A2 | pg_trgm GIN index with `postgresql_ops` in Alembic creates the index only on PostgreSQL and is skipped gracefully on SQLite | Code Examples | Migration would fail; need conditional index creation |
| A3 | Cross-join similarity query (`m1.id < m2.id`) is performant for ~150-300 memories per scan at demo scale | Code Examples | Could be slow for large scans; may need batch window |
| A4 | `Computed` with string concatenation using `\|\|` is immutable in PostgreSQL | Pitfall 2 | Would need to use `concat()` function or explicit IMMUTABLE cast |

## Open Questions

1. **Alembic GIN index on SQLite**
   - What we know: Alembic's `postgresql_using` and `postgresql_ops` kwargs are PostgreSQL-specific. SQLite migrations may raise if dialect check is not handled.
   - What's unclear: Does Alembic silently skip `postgresql_*` kwargs when running against SQLite, or does it error?
   - Recommendation: Wrap the GIN index creation in a dialect check: `if op.get_bind().dialect.name == "postgresql"`. Test by running migrations against the SQLite test fixture.

2. **Reconciliation timing within extraction pipeline**
   - What we know: D-05 says reconciliation runs post-extraction before activation. Current `merge_and_persist` already sets ACTIVE status.
   - What's unclear: Whether to modify `merge_and_persist` to keep status=CANDIDATE and add a separate activation step, or to run reconciliation after activation and dismiss duplicates.
   - Recommendation: Keep memories as CANDIDATE through merge, run reconciliation, then activate survivors. This matches the "AI proposes, deterministic system commits" principle. Requires modifying the existing `merge_and_persist` to not auto-activate.

3. **Evidence span text in search_vector**
   - What we know: D-09 says evidence_span snippets should be searchable. Computed column cannot reference JSONB.
   - What's unclear: Best approach to include snippet text in search without violating immutability.
   - Recommendation: During merge, extract all snippet text and concatenate into a new `evidence_text` column (plain Text). Include it in the Computed expression: `title || ' ' || summary || ' ' || confidence_reasoning || ' ' || COALESCE(evidence_text, '')`.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| PostgreSQL 18 | pg_trgm, GIN indexes | Yes (Docker) | 18-alpine | -- |
| pg_trgm extension | Similarity search, reconciliation | Yes (bundled with PG) | -- | LIKE fallback for tests |
| SQLite 3.31+ | Test Computed columns | Yes (macOS system) | 3.39+ | -- |
| aiosqlite | Test database driver | Yes (in requirements) | -- | -- |

**Missing dependencies with no fallback:** None
**Missing dependencies with fallback:** pg_trgm not available in SQLite tests - LIKE-based fallback is the strategy.

## Project Constraints (from CLAUDE.md)

- **No `any` types:** All action payloads, bulk request/response types, and frontend hooks must use proper TypeScript discriminated unions.
- **ABOUTME comments:** New core files (memory_curation.py, reconciler.py, memories-page.tsx, memory-card.tsx) must start with 2-line ABOUTME.
- **Biome formatting:** 2-space indent, 100-char width, double quotes, semicolons, trailing commas.
- **Ruff + Pyright:** Backend code must pass `ruff check` and Pyright strict mode. Snake_case functions, type annotations throughout.
- **Design system compliance:** Cards use `.surface-card`, CTAs use `bg-brand`, chips use `.chip` with semantic colors, motion uses 160ms hover / 280ms reveal.
- **Unit-of-work boundary:** Services must NOT call `session.commit()`. The `get_session` dependency handles commit/rollback.
- **Import organization:** Frontend uses `@/*` for src imports, `@shared/*` for shared. Backend uses `app.` package-root imports.
- **Existing patterns:** Use `_assert_scan_ownership()` for session-scoped access control. Use `DbSession` and `BrowserSessionDep` type aliases.
- **No Co-Author line** in commit messages.
- **Generated API:** After adding new backend endpoints, run `make gen-api` to regenerate the SDK, then use adapters in `frontend/src/api/`.
- **Test compatibility:** Migrations must work with SQLite (tests use `sqlite+aiosqlite://`). Use `sa.JSON()` not `JSONB` in migration DDL.

## Sources

### Primary (HIGH confidence)
- [PostgreSQL pg_trgm documentation](https://www.postgresql.org/docs/current/pgtrgm.html) - Functions, operators, GIN index syntax, thresholds
- [TanStack Query v5 Optimistic Updates](https://tanstack.com/query/latest/docs/framework/react/guides/optimistic-updates) - onMutate/onError/onSettled pattern
- [SQLAlchemy Computed columns](https://docs.sqlalchemy.org/en/20/core/defaults.html) - Computed construct, persisted parameter
- Project codebase: `backend/app/extraction/merger.py`, `backend/app/api/v1/memories.py`, `backend/app/services/extraction_service.py`

### Secondary (MEDIUM confidence)
- [REST API bulk operations patterns](https://www.mscharhag.com/api-design/bulk-and-batch-operations) - Batch endpoint design, partial success
- [Alembic pg_trgm migration pattern](https://ghost.n1zyy.com/pg_trgm-migrations-with-alembic/) - CREATE EXTENSION in upgrade()
- [SQLAlchemy SQLite computed column support](https://github.com/sqlalchemy/sqlalchemy/issues/5297) - Confirmed supported since SA 1.4

### Tertiary (LOW confidence)
- A1-A4 in Assumptions Log require validation during implementation

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - all libraries already in project, pg_trgm is well-documented PostgreSQL standard
- Architecture: HIGH - patterns follow established project conventions, locked decisions are clear
- Pitfalls: HIGH - identified from direct codebase analysis (SQLite test pattern, existing merger behavior)
- Search/Reconciliation queries: MEDIUM - pg_trgm syntax is documented but Alembic/SQLite interaction needs runtime validation

**Research date:** 2026-05-17
**Valid until:** 2026-06-17 (stable domain, no fast-moving dependencies)
