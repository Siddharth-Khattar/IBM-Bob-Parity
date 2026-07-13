# ABOUTME: Merge step that deduplicates extracted memories by content hash and validates confidence.
# ABOUTME: Applies source health gate (D-08) and deterministic confidence rules (D-06) before persistence.

from __future__ import annotations

import hashlib
import json
import logging
import uuid
from typing import TYPE_CHECKING

from app.db.models.memory_source_artifact import MemorySourceArtifact
from app.db.models.memory import ConfidenceLevel, Memory, MemoryStatus
from app.db.models.source_artifact import FetchStatus
from app.extraction.schemas import EvidenceSpan, ExtractedMemory

if TYPE_CHECKING:
    from sqlalchemy.ext.asyncio import AsyncSession

    from app.db.models.source_artifact import SourceArtifact

logger = logging.getLogger(__name__)


def compute_memory_hash(memory_type: str, title: str, summary: str) -> str:
    """Deterministic hash for dedup. Includes memory_type to prevent cross-type collisions (Pitfall 4).

    Same decision from different agents won't collide since memory_type is part of the hash input.
    """
    canonical = json.dumps(
        {"type": memory_type, "title": title.lower().strip(), "summary": summary.lower().strip()},
        sort_keys=True,
        ensure_ascii=False,
    )
    return hashlib.sha256(canonical.encode()).hexdigest()


def validate_source_health(
    artifact_ids: list[str],
    db_artifacts: dict[str, SourceArtifact],
) -> bool:
    """Check that at least one referenced artifact has fetch_status='ok' and a non-empty content_hash.

    Per D-08, this is the deterministic pre-activation gate. Memories referencing only
    unhealthy sources remain as CANDIDATE and cannot be activated.
    """
    for artifact_id in artifact_ids:
        artifact = db_artifacts.get(artifact_id)
        if artifact is None:
            continue
        if artifact.fetch_status == FetchStatus.OK and artifact.content_hash:
            return True
    return False


def _healthy_evidence_spans(
    evidence_spans: list[EvidenceSpan],
    db_artifacts: dict[str, SourceArtifact],
) -> list[EvidenceSpan]:
    """Return evidence spans that point to existing, healthy source artifacts."""
    healthy_spans: list[EvidenceSpan] = []
    seen_links: set[tuple[str, str, int, int]] = set()

    for span in evidence_spans:
        artifact = db_artifacts.get(span.artifact_id)
        if artifact is None:
            continue
        if artifact.fetch_status != FetchStatus.OK or not artifact.content_hash:
            continue

        link_key = (span.artifact_id, span.field_path, span.start_offset, span.end_offset)
        if link_key in seen_links:
            continue
        seen_links.add(link_key)
        healthy_spans.append(span)

    return healthy_spans


def enforce_confidence_rules(memory: ExtractedMemory) -> ConfidenceLevel:
    """Apply deterministic confidence rules per D-06.

    High confidence requires 2+ corroborating evidence spans. If a memory claims "high"
    confidence but has fewer than 2 evidence spans, it gets downgraded to MEDIUM.
    """
    if memory.confidence == "high" and len(memory.evidence_spans) < 2:
        logger.debug(
            "Downgrading confidence from high to medium: '%s' has %d evidence spans (need 2+)",
            memory.title,
            len(memory.evidence_spans),
        )
        return ConfidenceLevel.MEDIUM

    if memory.confidence == "high":
        return ConfidenceLevel.HIGH
    if memory.confidence == "medium":
        return ConfidenceLevel.MEDIUM
    return ConfidenceLevel.LOW


async def merge_and_persist(
    agent_results: dict[str, list[ExtractedMemory]],
    scan_id: uuid.UUID,
    repository_id: uuid.UUID,
    extraction_runs: dict[str, uuid.UUID],
    db: AsyncSession,
    artifact_map: dict[str, SourceArtifact],
) -> list[Memory]:
    """Deduplicate, validate, and persist memories from all agents.

    Steps per D-04, D-06, D-08:
    1. Compute content hash for dedup (skip if hash already seen)
    2. Validate source health (at least one referenced artifact is healthy)
    3. Enforce confidence rules (downgrade high -> medium if evidence < 2)
    4. Set status to ACTIVE if health passes, else CANDIDATE
    5. Build and persist Memory ORM instances
    """
    seen_hashes: set[str] = set()
    persisted: list[Memory] = []

    for agent_type, memories in agent_results.items():
        run_id = extraction_runs.get(agent_type)
        if run_id is None:
            logger.warning("No extraction_run_id for agent %s; skipping %d memories", agent_type, len(memories))
            continue

        for extracted in memories:
            content_hash = compute_memory_hash(agent_type, extracted.title, extracted.summary)

            # Dedup: skip if this content hash was already processed in this merge
            if content_hash in seen_hashes:
                logger.debug("Dedup: skipping duplicate memory '%s' from agent %s", extracted.title, agent_type)
                continue
            seen_hashes.add(content_hash)

            healthy_spans = _healthy_evidence_spans(extracted.evidence_spans, artifact_map)
            healthy_source_artifact_ids = sorted({span.artifact_id for span in healthy_spans})
            if not healthy_source_artifact_ids:
                logger.debug(
                    "Memory '%s' has no healthy source artifacts; will remain CANDIDATE",
                    extracted.title,
                )

            # Confidence enforcement
            confidence = enforce_confidence_rules(extracted)

            # All memories start as CANDIDATE; reconciler promotes survivors to ACTIVE
            status = MemoryStatus.CANDIDATE

            # Concatenate evidence snippets into searchable text column
            evidence_text = " ".join(span.snippet for span in extracted.evidence_spans if span.snippet)

            # Build payload JSONB with evidence and rationale
            payload = {
                "evidence_spans": [span.model_dump() for span in extracted.evidence_spans],
                "source_artifact_ids": healthy_source_artifact_ids,
                "rationale": extracted.rationale,
                "confidence_reasoning": extracted.confidence_reasoning,
            }

            memory = Memory(
                repository_id=repository_id,
                scan_id=scan_id,
                extraction_run_id=run_id,
                memory_type=agent_type,
                title=extracted.title,
                summary=extracted.summary,
                status=status,
                confidence_level=confidence,
                confidence_reasoning=extracted.confidence_reasoning,
                content_hash=content_hash,
                payload=payload,
                evidence_text=evidence_text or None,
            )
            db.add(memory)
            await db.flush()

            for span in healthy_spans:
                db.add(
                    MemorySourceArtifact(
                        memory_id=memory.id,
                        source_artifact_id=uuid.UUID(span.artifact_id),
                        field_path=span.field_path,
                        start_offset=span.start_offset,
                        end_offset=span.end_offset,
                        snippet=span.snippet,
                    )
                )
            persisted.append(memory)

    logger.info(
        "Merge complete: %d memories persisted (%d deduped)",
        len(persisted),
        sum(len(m) for m in agent_results.values()) - len(persisted),
    )
    return persisted
