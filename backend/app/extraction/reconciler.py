# ABOUTME: Fuzzy deduplication reconciler using pg_trgm similarity on the search_vector column.
# ABOUTME: Merges near-duplicate memories (lower confidence absorbed into higher) then activates survivors.

from __future__ import annotations

import uuid
from typing import TYPE_CHECKING, cast

from sqlalchemy import CursorResult, text

from app.db.models.memory import MemoryStatus
from app.logging import get_logger

if TYPE_CHECKING:
    from sqlalchemy.ext.asyncio import AsyncSession

_logger = get_logger("app.extraction.reconciler")

# Similarity threshold for pg_trgm; pairs scoring above this are considered near-duplicates.
SIMILARITY_THRESHOLD = 0.6

# Confidence ordering for tie-breaking during merge (higher index wins).
_CONFIDENCE_RANK = {"low": 0, "medium": 1, "high": 2}


async def find_similar_pairs(
    scan_id: uuid.UUID,
    db: AsyncSession,
) -> list[tuple[uuid.UUID, uuid.UUID, str, str, float]]:
    """Find pairs of CANDIDATE memories within the same scan that exceed the similarity threshold.

    Returns a list of tuples: (id_a, id_b, confidence_a, confidence_b, similarity_score).
    Uses pg_trgm similarity() on search_vector for PostgreSQL; returns empty list for SQLite.
    """
    # Detect dialect to gracefully degrade on SQLite (test environments)
    dialect = db.bind.dialect.name if db.bind else "unknown"
    if dialect != "postgresql":
        _logger.debug("reconciler_skipped_non_postgres", dialect=dialect)
        return []

    query = text(
        """
        SELECT a.id, b.id,
               a.confidence_level, b.confidence_level,
               similarity(a.search_vector, b.search_vector) AS sim
        FROM memories a
        JOIN memories b ON a.id < b.id
        WHERE a.scan_id = :scan_id
          AND b.scan_id = :scan_id
          AND a.status = :status
          AND b.status = :status
          AND similarity(a.search_vector, b.search_vector) > :threshold
        ORDER BY sim DESC
        """
    )
    result = await db.execute(
        query,
        {
            "scan_id": scan_id,
            "status": MemoryStatus.CANDIDATE,
            "threshold": SIMILARITY_THRESHOLD,
        },
    )
    return [(row[0], row[1], row[2], row[3], row[4]) for row in result.all()]


async def reconcile_fuzzy_duplicates(
    scan_id: uuid.UUID,
    db: AsyncSession,
) -> int:
    """Auto-merge near-duplicate CANDIDATE memories within a scan.

    For each similar pair, the memory with lower confidence is dismissed and its
    superseded_by field is set to the higher-confidence survivor. When confidence
    is equal, the first (by ID sort) survives.

    Returns the number of memories dismissed through reconciliation.
    """
    pairs = await find_similar_pairs(scan_id, db)
    if not pairs:
        return 0

    # Track which IDs have already been dismissed to avoid cascading conflicts
    dismissed: set[uuid.UUID] = set()
    reconciled_count = 0

    for id_a, id_b, conf_a, conf_b, sim_score in pairs:
        # Skip pairs where either side was already dismissed in this pass
        if id_a in dismissed or id_b in dismissed:
            continue

        rank_a = _CONFIDENCE_RANK.get(conf_a, 0)
        rank_b = _CONFIDENCE_RANK.get(conf_b, 0)

        # Higher confidence survives; on tie, earlier ID (id_a < id_b) survives
        if rank_a >= rank_b:
            survivor_id, loser_id = id_a, id_b
        else:
            survivor_id, loser_id = id_b, id_a

        stmt = text(
            """
            UPDATE memories
            SET status = :dismissed_status, superseded_by = :survivor_id
            WHERE id = :loser_id AND status = :candidate_status
            """
        )
        await db.execute(
            stmt,
            {
                "dismissed_status": MemoryStatus.DISMISSED,
                "survivor_id": survivor_id,
                "candidate_status": MemoryStatus.CANDIDATE,
                "loser_id": loser_id,
            },
        )
        dismissed.add(loser_id)
        reconciled_count += 1

        _logger.debug(
            "reconciler_merged_pair",
            survivor=str(survivor_id),
            loser=str(loser_id),
            similarity=round(sim_score, 3),
        )

    _logger.info("reconciler_complete", scan_id=str(scan_id), reconciled=reconciled_count)
    return reconciled_count


async def activate_survivors(
    scan_id: uuid.UUID,
    db: AsyncSession,
) -> int:
    """Promote remaining CANDIDATE memories with healthy source links to ACTIVE status.

    Called after reconciliation so only non-duplicate, non-dismissed memories with at
    least one currently healthy referenced artifact become active. Candidate memories
    without healthy provenance remain CANDIDATE for review.
    """
    raw_result = await db.execute(
        text(
            """
            UPDATE memories
            SET status = :active_status
            WHERE scan_id = :scan_id AND status = :candidate_status
              AND EXISTS (
                  SELECT 1
                  FROM memory_source_artifacts msa
                  JOIN source_artifacts sa ON sa.id = msa.source_artifact_id
                  WHERE msa.memory_id = memories.id
                    AND sa.fetch_status = :healthy_status
                    AND sa.content_hash IS NOT NULL
                    AND sa.content_hash != ''
              )
            """
        ),
        {
            "active_status": MemoryStatus.ACTIVE,
            "scan_id": scan_id,
            "candidate_status": MemoryStatus.CANDIDATE,
            "healthy_status": "ok",
        },
    )
    cursor_result = cast(CursorResult[tuple[()]], raw_result)
    activated = cursor_result.rowcount
    _logger.info("activate_survivors_complete", scan_id=str(scan_id), activated=activated)
    return activated
