"""phase1_source_attempts

Revision ID: c9b7a1d4e2f6
Revises: b4e8f9a21c67
Create Date: 2026-05-17 00:00:00.000000+00:00
"""

from __future__ import annotations

from collections.abc import Sequence

from alembic import op
import sqlalchemy as sa

revision: str = "c9b7a1d4e2f6"
down_revision: str | None = "b4e8f9a21c67"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "scan_source_attempts",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("scan_id", sa.UUID(), nullable=False),
        sa.Column("source_type", sa.String(length=64), nullable=False),
        sa.Column("status", sa.String(length=16), nullable=False),
        sa.Column("artifacts_expected", sa.Integer(), server_default="0", nullable=False),
        sa.Column("artifacts_fetched", sa.Integer(), server_default="0", nullable=False),
        sa.Column("latest_error", sa.Text(), nullable=True),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.ForeignKeyConstraint(["scan_id"], ["scans.id"], name=op.f("fk_scan_source_attempts_scan_id_scans")),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_scan_source_attempts")),
        sa.UniqueConstraint(
            "scan_id",
            "source_type",
            name="uq_scan_source_attempts_scan_id_source_type",
        ),
    )
    op.create_index("ix_scan_source_attempts_scan_id", "scan_source_attempts", ["scan_id"])


def downgrade() -> None:
    op.drop_index("ix_scan_source_attempts_scan_id", table_name="scan_source_attempts")
    op.drop_table("scan_source_attempts")
