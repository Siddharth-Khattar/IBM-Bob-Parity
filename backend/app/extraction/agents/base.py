# ABOUTME: Abstract base class defining the contract for extraction agents.
# ABOUTME: Handles chunking, serialization, LLM calls with error resilience, and token tracking.

from __future__ import annotations

import logging
from abc import ABC, abstractmethod
from typing import TYPE_CHECKING

from app.extraction.chunker import chunk_artifacts, serialize_artifact
from app.extraction.llm.protocol import ExtractionRefusalError, LLMProviderError
from app.extraction.schemas import ExtractedMemory, ExtractionResult

if TYPE_CHECKING:
    from app.db.models.source_artifact import SourceArtifact
    from app.extraction.llm.protocol import LLMProvider

logger = logging.getLogger(__name__)

_ARTIFACT_SEPARATOR = "\n---\n"


class BaseExtractionAgent(ABC):
    """Base class for all specialist extraction agents.

    Subclasses set agent_type and memory_type class attributes and implement
    the system_prompt property with their tuned extraction instructions.
    """

    agent_type: str
    """Identifier for this agent type (e.g. 'decision', 'pattern')."""

    memory_type: str
    """The MemoryType value this agent produces."""

    def __init__(self) -> None:
        self._tokens_used: int = 0

    @property
    def tokens_used(self) -> int:
        """Total tokens consumed during the last extract() invocation."""
        return self._tokens_used

    @property
    @abstractmethod
    def system_prompt(self) -> str:
        """The tuned system prompt instructing the LLM what to extract."""
        ...

    async def extract(
        self,
        artifacts: list[SourceArtifact],
        provider: LLMProvider,
    ) -> list[ExtractedMemory]:
        """Run extraction across all artifacts, chunking to stay within token budget.

        Calls the LLM provider for each chunk, collects results, and handles failures
        gracefully (logs and skips failed chunks rather than aborting the entire run).
        """
        self._tokens_used = 0
        all_memories: list[ExtractedMemory] = []

        chunks = chunk_artifacts(artifacts, provider)

        for chunk_index, chunk in enumerate(chunks):
            serialized_parts = [serialize_artifact(a) for a in chunk]
            serialized = _ARTIFACT_SEPARATOR.join(serialized_parts)

            # Track token usage for this chunk
            self._tokens_used += provider.count_tokens(serialized)

            try:
                result: ExtractionResult = await provider.extract(
                    system_prompt=self.system_prompt,
                    user_content=serialized,
                    response_model=ExtractionResult,
                )
                all_memories.extend(result.memories)
            except ExtractionRefusalError as exc:
                logger.warning(
                    "Agent %s chunk %d/%d: LLM refused extraction - %s",
                    self.agent_type,
                    chunk_index + 1,
                    len(chunks),
                    exc.refusal,
                )
            except LLMProviderError:
                raise
            except Exception:
                logger.exception(
                    "Agent %s chunk %d/%d: unexpected error during extraction",
                    self.agent_type,
                    chunk_index + 1,
                    len(chunks),
                )

        return all_memories
