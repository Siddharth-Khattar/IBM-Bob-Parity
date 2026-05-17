"""phase2_events

Revision ID: 1c05ff259d04
Revises: 193d74b1df83
Create Date: 2026-05-16 21:23:00.000000+00:00
"""

from __future__ import annotations

from collections.abc import Sequence

from alembic import op
import sqlalchemy as sa

revision: str = "1c05ff259d04"
down_revision: str | None = "193d74b1df83"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # Add depth_preset column to scans table
    op.add_column("scans", sa.Column("depth_preset", sa.String(length=16), nullable=True))

    # Create scan_events append-only table for SSE event persistence and replay
    op.create_table(
        "scan_events",
        sa.Column("id", sa.BigInteger().with_variant(sa.Integer(), "sqlite"), autoincrement=True, nullable=False),
        sa.Column("scan_id", sa.UUID(), nullable=False),
        sa.Column("event_type", sa.String(length=64), nullable=False),
        sa.Column("payload", sa.JSON(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.text("(CURRENT_TIMESTAMP)"), nullable=False
        ),
        sa.ForeignKeyConstraint(["scan_id"], ["scans.id"], name=op.f("fk_scan_events_scan_id_scans")),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_scan_events")),
    )
    op.create_index("ix_scan_events_scan_id_id", "scan_events", ["scan_id", "id"])


def downgrade() -> None:
    op.drop_index("ix_scan_events_scan_id_id", table_name="scan_events")
    op.drop_table("scan_events")
    op.drop_column("scans", "depth_preset")
