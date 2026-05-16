# ABOUTME: Specialist extraction agents sub-package.
# ABOUTME: Each agent is tuned for one memory type and produces typed ExtractedMemory records.

from app.extraction.agents.base import BaseExtractionAgent
from app.extraction.agents.decision import DecisionAgent

__all__ = ["BaseExtractionAgent", "DecisionAgent"]
