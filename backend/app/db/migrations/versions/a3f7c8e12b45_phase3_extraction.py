"""phase3_extraction

Revision ID: a3f7c8e12b45
Revises: 1c05ff259d04
Create Date: 2026-05-17 00:00:00.000000+00:00
"""

from __future__ import annotations

from collections.abc import Sequence

from alembic import op
import sqlalchemy as sa

revision: str = "a3f7c8e12b45"
down_revision: str | None = "1c05ff259d04"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # Create extraction_runs table first (memories references it via FK)
    op.create_table(
        "extraction_runs",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("scan_id", sa.UUID(), nullable=False),
        sa.Column("agent_type", sa.String(length=32), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("memories_produced", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("tokens_used", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(["scan_id"], ["scans.id"], name=op.f("fk_extraction_runs_scan_id_scans")),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_extraction_runs")),
    )
    op.create_index(op.f("ix_extraction_runs_scan_id"), "extraction_runs", ["scan_id"])

    # Create memories table (depends on extraction_runs, repositories, scans)
    op.create_table(
        "memories",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("repository_id", sa.UUID(), nullable=False),
        sa.Column("scan_id", sa.UUID(), nullable=False),
        sa.Column("extraction_run_id", sa.UUID(), nullable=False),
        sa.Column("memory_type", sa.String(length=32), nullable=False),
        sa.Column("subtype", sa.String(length=64), nullable=True),
        sa.Column("title", sa.Text(), nullable=False),
        sa.Column("summary", sa.Text(), nullable=False),
        sa.Column("status", sa.String(length=16), nullable=False, server_default="candidate"),
        sa.Column("confidence_level", sa.String(length=8), nullable=False),
        sa.Column("confidence_reasoning", sa.Text(), nullable=False),
        sa.Column("content_hash", sa.String(length=64), nullable=False),
        sa.Column("payload", sa.JSON(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.ForeignKeyConstraint(
            ["extraction_run_id"], ["extraction_runs.id"], name=op.f("fk_memories_extraction_run_id_extraction_runs")
        ),
        sa.ForeignKeyConstraint(
            ["repository_id"], ["repositories.id"], name=op.f("fk_memories_repository_id_repositories")
        ),
        sa.ForeignKeyConstraint(["scan_id"], ["scans.id"], name=op.f("fk_memories_scan_id_scans")),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_memories")),
    )
    op.create_index(op.f("ix_memories_content_hash"), "memories", ["content_hash"], unique=True)
    op.create_index(op.f("ix_memories_repository_id"), "memories", ["repository_id"])
    op.create_index(op.f("ix_memories_scan_id"), "memories", ["scan_id"])


def downgrade() -> None:
    op.drop_index(op.f("ix_memories_scan_id"), table_name="memories")
    op.drop_index(op.f("ix_memories_repository_id"), table_name="memories")
    op.drop_index(op.f("ix_memories_content_hash"), table_name="memories")
    op.drop_table("memories")
    op.drop_index(op.f("ix_extraction_runs_scan_id"), table_name="extraction_runs")
    op.drop_table("extraction_runs")
