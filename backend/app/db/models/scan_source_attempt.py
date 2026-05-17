# ABOUTME: Durable per-source scan attempt state for snapshots and recovery.
# ABOUTME: Tracks fetch status, counts, errors, and timing independently from append-only scan events.

from __future__ import annotations

import uuid
from datetime import datetime
from enum import StrEnum

from sqlalchemy import DateTime, ForeignKey, Index, Integer, String, Text, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class ScanSourceAttemptStatus(StrEnum):
    WAITING = "waiting"
    FETCHING = "fetching"
    COMPLETE = "complete"
    EMPTY = "empty"
    FAILED = "failed"
    UNSUPPORTED = "unsupported"
    SKIPPED = "skipped"


class ScanSourceAttempt(Base):
    __tablename__ = "scan_source_attempts"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    scan_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("scans.id"), nullable=False)
    source_type: Mapped[str] = mapped_column(String(64), nullable=False)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default=ScanSourceAttemptStatus.WAITING.value)
    artifacts_expected: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    artifacts_fetched: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    latest_error: Mapped[str | None] = mapped_column(Text, nullable=True)
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    __table_args__ = (
        UniqueConstraint("scan_id", "source_type", name="uq_scan_source_attempts_scan_id_source_type"),
        Index("ix_scan_source_attempts_scan_id", "scan_id"),
    )
