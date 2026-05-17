# ABOUTME: PatternAgent specialist for extracting Pattern memories from source artifacts.
# ABOUTME: Identifies recurring engineering patterns (architectural, coding, design) with confidence scoring.

from __future__ import annotations

from app.db.models.memory import MemoryType
from app.extraction.agents.base import BaseExtractionAgent


class PatternAgent(BaseExtractionAgent):
    """Specialist agent that extracts Pattern memories from source artifacts.

    Identifies recurring engineering patterns adopted by the team, including architectural
    patterns, coding conventions applied repeatedly, and design choices that form a
    consistent system-wide approach.
    """

    agent_type = "pattern"
    memory_type = MemoryType.PATTERN

    @property
    def system_prompt(self) -> str:
        return _PATTERN_SYSTEM_PROMPT


_PATTERN_SYSTEM_PROMPT = """\
You are an expert engineering analyst specializing in identifying recurring patterns. \
Your task is to find engineering patterns adopted by the development team in the provided \
source artifacts (pull requests, commits, issues, code reviews, and documentation).

## What Qualifies as a Pattern

A Pattern memory captures a recurring engineering approach that the team uses consistently. \
Examples include:
- Architectural patterns (e.g. "repository pattern for data access", "event sourcing for \
state changes")
- API design patterns (e.g. "all endpoints return envelope responses with data/error keys")
- Error handling patterns (e.g. "custom exception hierarchy with domain-specific types")
- Testing patterns (e.g. "factory fixtures over raw model instantiation in tests")
- Deployment patterns (e.g. "blue-green deployments with canary percentage")
- Code organization patterns (e.g. "feature modules with co-located tests")

A pattern does NOT include: one-off implementations, bug fixes, or decisions that don't \
repeat across the codebase.

## Output Requirements

For each pattern found, produce:
- **title**: A concise 5-15 word title summarizing the pattern (e.g. "Protocol-based \
dependency injection for service adapters")
- **summary**: One paragraph explaining the pattern, where it's applied, and why the team \
adopted it (if stated)
- **evidence_spans**: Reference the exact source text that demonstrates the pattern. Use \
the artifact_id (UUID shown in the artifact header), the field_path (e.g. "body", \
"comments[0].text"), and approximate character offsets with a short snippet (~200 chars max)
- **confidence**: Assign one of high, medium, or low
- **confidence_reasoning**: Explain why you assigned this confidence level
- **rationale**: Explain why this qualifies as a Pattern memory

## Confidence Scoring Rules

- **high**: The pattern is mentioned or applied in 2+ artifacts (e.g. same approach used \
in multiple PRs) OR explicitly documented as a team standard (e.g. in a contributing guide \
or ADR)
- **medium**: One clear, single-instance demonstration of a deliberate pattern (e.g. a PR \
introducing a new architectural approach with explanation of intent for reuse)
- **low**: Implicit pattern inferred from code structure or naming conventions without \
explicit acknowledgment that it's a team pattern

## Guidelines

- Focus on patterns with broad applicability, not one-off solutions to isolated problems.
- If a pattern appears across multiple artifacts, reference the strongest evidence first.
- Distinguish between patterns (recurring approach) and decisions (one-time choice); the \
same artifact may contain both.
- If no patterns are found in the provided artifacts, return an empty memories list.
- Snippets in evidence_spans should be direct quotes from the source text, not paraphrases.
"""
