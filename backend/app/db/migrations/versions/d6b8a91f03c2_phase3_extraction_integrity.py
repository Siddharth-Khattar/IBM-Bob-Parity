"""phase3_extraction_integrity

Revision ID: d6b8a91f03c2
Revises: b4e8f9a21c67
Create Date: 2026-05-17 00:00:00.000000+00:00
"""

from __future__ import annotations

from collections.abc import Sequence

from alembic import op
import sqlalchemy as sa

revision: str = "d6b8a91f03c2"
down_revision: str | None = "b4e8f9a21c67"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "extraction_runs",
        sa.Column("status", sa.String(length=16), nullable=False, server_default="running"),
    )
    op.add_column(
        "extraction_runs",
        sa.Column("failure_count", sa.Integer(), nullable=False, server_default="0"),
    )
    op.add_column("extraction_runs", sa.Column("error_type", sa.String(length=64), nullable=True))
    op.create_index(op.f("ix_extraction_runs_scan_id_status"), "extraction_runs", ["scan_id", "status"])

    op.create_table(
        "memory_source_artifacts",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("memory_id", sa.UUID(), nullable=False),
        sa.Column("source_artifact_id", sa.UUID(), nullable=False),
        sa.Column("field_path", sa.String(length=256), nullable=False),
        sa.Column("start_offset", sa.Integer(), nullable=False),
        sa.Column("end_offset", sa.Integer(), nullable=False),
        sa.Column("snippet", sa.Text(), nullable=False),
        sa.ForeignKeyConstraint(
            ["memory_id"], ["memories.id"], name=op.f("fk_memory_source_artifacts_memory_id_memories")
        ),
        sa.ForeignKeyConstraint(
            ["source_artifact_id"],
            ["source_artifacts.id"],
            name=op.f("fk_memory_source_artifacts_source_artifact_id_source_artifacts"),
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_memory_source_artifacts")),
        sa.UniqueConstraint(
            "memory_id",
            "source_artifact_id",
            "field_path",
            "start_offset",
            "end_offset",
            name="uq_memory_source_artifacts_span",
        ),
    )
    op.create_index(
        "ix_memory_source_artifacts_memory_id",
        "memory_source_artifacts",
        ["memory_id"],
    )
    op.create_index(
        "ix_memory_source_artifacts_source_artifact_id",
        "memory_source_artifacts",
        ["source_artifact_id"],
    )
    op.create_index(
        "ix_memory_source_artifacts_memory_source",
        "memory_source_artifacts",
        ["memory_id", "source_artifact_id"],
    )


def downgrade() -> None:
    op.drop_index("ix_memory_source_artifacts_memory_source", table_name="memory_source_artifacts")
    op.drop_index("ix_memory_source_artifacts_source_artifact_id", table_name="memory_source_artifacts")
    op.drop_index("ix_memory_source_artifacts_memory_id", table_name="memory_source_artifacts")
    op.drop_table("memory_source_artifacts")
    op.drop_index(op.f("ix_extraction_runs_scan_id_status"), table_name="extraction_runs")
    op.drop_column("extraction_runs", "error_type")
    op.drop_column("extraction_runs", "failure_count")
    op.drop_column("extraction_runs", "status")
