# ABOUTME: SQLAlchemy ORM models. Importing this package registers every model with the Declarative metadata.
# ABOUTME: Add new model modules here so Alembic autogenerate sees them.

from app.db.models.browser_session import BrowserSession
from app.db.models.extraction_run import ExtractionRun
from app.db.models.memory import Memory
from app.db.models.memory_source_artifact import MemorySourceArtifact
from app.db.models.repository import Repository
from app.db.models.scan import Scan
from app.db.models.scan_event import ScanEvent
from app.db.models.scan_source_attempt import ScanSourceAttempt
from app.db.models.source_artifact import SourceArtifact
from app.db.models.vcs_connection import VCSConnection

__all__ = [
    "BrowserSession",
    "ExtractionRun",
    "Memory",
    "MemorySourceArtifact",
    "Repository",
    "Scan",
    "ScanEvent",
    "ScanSourceAttempt",
    "SourceArtifact",
    "VCSConnection",
]
