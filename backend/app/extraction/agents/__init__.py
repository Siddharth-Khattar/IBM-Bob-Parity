# ABOUTME: Specialist extraction agents sub-package.
# ABOUTME: Each agent is tuned for one memory type and produces typed ExtractedMemory records.

from app.extraction.agents.base import BaseExtractionAgent
from app.extraction.agents.bug_lesson import BugLessonAgent
from app.extraction.agents.convention import ConventionAgent
from app.extraction.agents.decision import DecisionAgent
from app.extraction.agents.pattern import PatternAgent
from app.extraction.agents.rejected import RejectedApproachAgent
from app.extraction.agents.risk import RiskAgent

ALL_AGENTS: list[type[BaseExtractionAgent]] = [
    DecisionAgent,
    RejectedApproachAgent,
    PatternAgent,
    BugLessonAgent,
    ConventionAgent,
    RiskAgent,
]

__all__ = [
    "ALL_AGENTS",
    "BaseExtractionAgent",
    "BugLessonAgent",
    "ConventionAgent",
    "DecisionAgent",
    "PatternAgent",
    "RejectedApproachAgent",
    "RiskAgent",
]
