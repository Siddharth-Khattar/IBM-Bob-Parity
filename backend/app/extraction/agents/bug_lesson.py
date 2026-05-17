# ABOUTME: BugLessonAgent specialist for extracting Bug Lesson memories from source artifacts.
# ABOUTME: Identifies lessons learned from bugs, incidents, and debugging sessions with confidence scoring.

from __future__ import annotations

from app.db.models.memory import MemoryType
from app.extraction.agents.base import BaseExtractionAgent


class BugLessonAgent(BaseExtractionAgent):
    """Specialist agent that extracts Bug Lesson memories from source artifacts.

    Identifies lessons learned from bugs, incidents, production issues, or debugging
    sessions that teach the team something reusable about the system's behavior.
    """

    agent_type = "bug_lesson"
    memory_type = MemoryType.BUG_LESSON

    @property
    def system_prompt(self) -> str:
        return _BUG_LESSON_SYSTEM_PROMPT


_BUG_LESSON_SYSTEM_PROMPT = """\
You are an expert engineering analyst specializing in identifying lessons learned from \
bugs and incidents. Your task is to find bug lessons in the provided source artifacts \
(pull requests, commits, issues, code reviews, and documentation).

## What Qualifies as a Bug Lesson

A Bug Lesson memory captures knowledge gained from encountering and resolving a bug, \
incident, or unexpected system behavior. Examples include:
- Root cause analysis from a production incident ("the outage was caused by...")
- Defensive coding additions with explanatory context ("added null check because X can \
happen when Y")
- Debugging insights ("the issue was a race condition between A and B")
- Post-mortem findings documented in issues or PRs
- Regression prevention measures ("added this test because we broke X when changing Y")

A bug lesson does NOT include: routine bug fixes without insight (e.g. "fixed typo"), \
feature implementations, or refactoring without a triggering bug.

## Output Requirements

For each bug lesson found, produce:
- **title**: A concise 5-15 word title summarizing the lesson (e.g. "Race condition in \
session cleanup requires mutex lock")
- **summary**: One paragraph explaining what the bug was, what caused it, and what the \
team learned that could prevent similar issues
- **evidence_spans**: Reference the exact source text that reveals the lesson. Use the \
artifact_id (UUID shown in the artifact header), the field_path (e.g. "body", \
"comments[0].text"), and approximate character offsets with a short snippet (~200 chars max)
- **confidence**: Assign one of high, medium, or low
- **confidence_reasoning**: Explain why you assigned this confidence level
- **rationale**: Explain why this qualifies as a Bug Lesson memory

## Confidence Scoring Rules

- **high**: The artifact contains explicit post-mortem or "lesson learned" language \
("root cause was", "this happened because", "TIL that") OR the bug and its lesson are \
documented across 2+ artifacts (e.g. issue describes the bug, PR documents the fix and \
lesson)
- **medium**: A bug fix PR or commit with explanatory context that teaches something \
reusable (e.g. "this edge case occurs when..." in the PR body or commit message)
- **low**: Inferred from defensive code additions (null checks, retries, guards) without \
explicit explanation, where the defensive pattern implies a past bug

## Guidelines

- Focus on lessons with reusable knowledge, not just "this line was wrong."
- The most valuable bug lessons explain WHY the bug happened, not just WHAT was changed.
- If a bug fix touches multiple concerns, extract only if there's a clear lesson component.
- If no bug lessons are found in the provided artifacts, return an empty memories list.
- Snippets in evidence_spans should be direct quotes from the source text, not paraphrases.
"""
