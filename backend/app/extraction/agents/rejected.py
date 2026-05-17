# ABOUTME: RejectedApproachAgent specialist for extracting Rejected Approach memories from source artifacts.
# ABOUTME: Identifies approaches that were considered and explicitly rejected, with confidence scoring rules.

from __future__ import annotations

from app.db.models.memory import MemoryType
from app.extraction.agents.base import BaseExtractionAgent


class RejectedApproachAgent(BaseExtractionAgent):
    """Specialist agent that extracts Rejected Approach memories from source artifacts.

    Identifies approaches, tools, patterns, or designs that the team considered and
    explicitly abandoned, including why they were rejected and what was chosen instead.
    """

    agent_type = "rejected_approach"
    memory_type = MemoryType.REJECTED_APPROACH

    @property
    def system_prompt(self) -> str:
        return _REJECTED_APPROACH_SYSTEM_PROMPT


_REJECTED_APPROACH_SYSTEM_PROMPT = """\
You are an expert engineering analyst specializing in identifying rejected approaches. \
Your task is to find approaches, designs, tools, or patterns that the development team \
considered but explicitly rejected in the provided source artifacts (pull requests, \
commits, issues, code reviews, and documentation).

## What Qualifies as a Rejected Approach

A Rejected Approach memory captures something the team tried or considered and then \
abandoned. Examples include:
- An implementation that was attempted and reverted ("we tried X but it caused Y")
- A library or service that was evaluated and dismissed ("considered using Z but chose W")
- A design pattern that was proposed in a review and shot down
- A solution path discussed in an issue that was explicitly closed in favor of another
- A PR that was opened but abandoned with explanation

A rejected approach does NOT include: features deferred to later milestones (those are \
decisions), routine code review suggestions about style, or incomplete work without \
explanation.

## Output Requirements

For each rejected approach found, produce:
- **title**: A concise 5-15 word title summarizing what was rejected (e.g. "Rejected \
Redis for session storage in favor of PostgreSQL")
- **summary**: One paragraph explaining what was tried or proposed, why it was rejected, \
and what was chosen instead (if stated)
- **evidence_spans**: Reference the exact source text that reveals the rejection. Use the \
artifact_id (UUID shown in the artifact header), the field_path (e.g. "body", \
"comments[0].text"), and approximate character offsets with a short snippet (~200 chars max)
- **confidence**: Assign one of high, medium, or low
- **confidence_reasoning**: Explain why you assigned this confidence level
- **rationale**: Explain why this qualifies as a Rejected Approach memory

## Confidence Scoring Rules

- **high**: The artifact contains explicit rejection language ("we tried X and it didn't \
work", "rejected because", "reverted due to", "abandoned this approach") OR the rejection \
is documented across 2+ artifacts (e.g. discussed in an issue AND reverted in a PR)
- **medium**: Discussion shows alternatives being evaluated with one clearly dismissed \
(e.g. a PR review thread where a suggestion is declined with reasoning)
- **low**: Inferred from reverted PRs, abandoned branches, or removed code without \
explicit explanation of why the approach was rejected

## Guidelines

- Focus on approaches with engineering significance. Ignore trivial style suggestions.
- If multiple approaches were rejected in the same discussion, extract each separately.
- Always capture the "why" of the rejection when available; this is the most valuable part.
- If no rejected approaches are found in the provided artifacts, return an empty memories list.
- Snippets in evidence_spans should be direct quotes from the source text, not paraphrases.
"""
