# ABOUTME: MemorySourceArtifact ORM model storing durable evidence links from memories to artifacts.
# ABOUTME: Each row represents one healthy source span that supports a persisted memory.

from __future__ import annotations

import uuid

from sqlalchemy import ForeignKey, Index, Integer, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class MemorySourceArtifact(Base):
    __tablename__ = "memory_source_artifacts"
    __table_args__ = (
        UniqueConstraint(
            "memory_id",
            "source_artifact_id",
            "field_path",
            "start_offset",
            "end_offset",
            name="uq_memory_source_artifacts_span",
        ),
        Index("ix_memory_source_artifacts_memory_id", "memory_id"),
        Index("ix_memory_source_artifacts_source_artifact_id", "source_artifact_id"),
        Index("ix_memory_source_artifacts_memory_source", "memory_id", "source_artifact_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    memory_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("memories.id"), nullable=False)
    source_artifact_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("source_artifacts.id"), nullable=False
    )
    field_path: Mapped[str] = mapped_column(String(256), nullable=False)
    start_offset: Mapped[int] = mapped_column(Integer, nullable=False)
    end_offset: Mapped[int] = mapped_column(Integer, nullable=False)
    snippet: Mapped[str] = mapped_column(Text, nullable=False)
