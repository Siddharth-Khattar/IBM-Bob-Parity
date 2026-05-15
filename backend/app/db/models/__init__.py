# ABOUTME: SQLAlchemy ORM models. Importing this package registers every model with the Declarative metadata.
# ABOUTME: Add new model modules here so Alembic autogenerate sees them.

from app.db.models.item import Item

__all__ = ["Item"]
