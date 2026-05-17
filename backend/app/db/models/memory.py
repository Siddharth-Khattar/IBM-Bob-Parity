# ABOUTME: Memory ORM model storing extracted codebase memories with typed enums.
# ABOUTME: Each memory is linked to a repository, scan, and extraction run via FKs with JSONB payload.

from __future__ import annotations

import uuid
from datetime import datetime
from enum import StrEnum

from sqlalchemy import Computed, DateTime, ForeignKey, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.ext.mutable import MutableDict
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class MemoryType(StrEnum):
    DECISION = "decision"
    REJECTED_APPROACH = "rejected_approach"
    PATTERN = "pattern"
    BUG_LESSON = "bug_lesson"
    CONVENTION = "convention"
    RISK = "risk"


class ConfidenceLevel(StrEnum):
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"


class MemoryStatus(StrEnum):
    CANDIDATE = "candidate"
    ACTIVE = "active"
    DISMISSED = "dismissed"
    FLAGGED = "flagged"
    CONFIRMED = "confirmed"


class Memory(Base):
    __tablename__ = "memories"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    repository_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("repositories.id"), nullable=False)
    scan_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("scans.id"), nullable=False)
    extraction_run_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("extraction_runs.id"), nullable=False
    )
    memory_type: Mapped[str] = mapped_column(String(32), nullable=False)
    subtype: Mapped[str | None] = mapped_column(String(64), nullable=True)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default=MemoryStatus.CANDIDATE)
    confidence_level: Mapped[str] = mapped_column(String(8), nullable=False)
    confidence_reasoning: Mapped[str] = mapped_column(Text, nullable=False)
    content_hash: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, index=True)
    payload: Mapped[dict] = mapped_column(MutableDict.as_mutable(JSONB), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # Phase 4 curation columns
    superseded_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("memories.id"), nullable=True
    )
    edited_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    evidence_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    search_vector: Mapped[str | None] = mapped_column(
        Text,
        Computed(
            "COALESCE(title, '') || ' ' || COALESCE(summary, '') || ' '"
            " || COALESCE(confidence_reasoning, '') || ' ' || COALESCE(evidence_text, '')"
        ),
        nullable=True,
    )
