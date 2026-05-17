"""phase4_curation

Revision ID: b4e8f9a21c67
Revises: a3f7c8e12b45
Create Date: 2026-05-17 00:00:00.000000+00:00
"""

from __future__ import annotations

from collections.abc import Sequence

from alembic import op
import sqlalchemy as sa

revision: str = "b4e8f9a21c67"
down_revision: str | None = "a3f7c8e12b45"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    bind = op.get_bind()
    is_pg = bind.dialect.name == "postgresql"

    # Enable pg_trgm extension for fuzzy text search (PostgreSQL only)
    if is_pg:
        op.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm")

    # Add new columns to memories table
    op.add_column("memories", sa.Column("superseded_by", sa.UUID(), nullable=True))
    op.add_column("memories", sa.Column("edited_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("memories", sa.Column("evidence_text", sa.Text(), nullable=True))

    # Self-referential FK: superseded_by -> memories.id (PostgreSQL only; SQLite lacks ALTER for FKs)
    if is_pg:
        op.create_foreign_key(
            "fk_memories_superseded_by",
            "memories",
            "memories",
            ["superseded_by"],
            ["id"],
        )

    # Generated search_vector column and GIN index (PostgreSQL only)
    if is_pg:
        op.execute(
            """
            ALTER TABLE memories
            ADD COLUMN search_vector TEXT
            GENERATED ALWAYS AS (
                COALESCE(title, '') || ' ' || COALESCE(summary, '') || ' '
                || COALESCE(confidence_reasoning, '') || ' ' || COALESCE(evidence_text, '')
            ) STORED
            """
        )
        op.execute(
            """
            CREATE INDEX ix_memories_search_vector_trgm
            ON memories USING gin (search_vector gin_trgm_ops)
            """
        )


def downgrade() -> None:
    bind = op.get_bind()
    is_pg = bind.dialect.name == "postgresql"

    if is_pg:
        op.execute("DROP INDEX IF EXISTS ix_memories_search_vector_trgm")
        op.drop_column("memories", "search_vector")
        op.drop_constraint("fk_memories_superseded_by", "memories", type_="foreignkey")

    op.drop_column("memories", "evidence_text")
    op.drop_column("memories", "edited_at")
    op.drop_column("memories", "superseded_by")
