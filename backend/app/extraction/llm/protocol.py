# ABOUTME: Protocol definition for LLM provider adapters used by extraction agents.
# ABOUTME: Allows provider-swapping (OpenAI, Anthropic, etc.) without changing agent code.

from __future__ import annotations

from typing import Protocol, TypeVar

from pydantic import BaseModel

T = TypeVar("T", bound=BaseModel)


class ExtractionRefusalError(Exception):
    """Raised when the LLM refuses to produce structured output (safety filter or content policy)."""

    def __init__(self, refusal: str) -> None:
        self.refusal = refusal
        super().__init__(f"LLM refused extraction: {refusal}")


class LLMProvider(Protocol):
    """Contract for LLM provider adapters. Implementations must return
    a parsed Pydantic model from the structured output response."""

    async def extract(
        self,
        system_prompt: str,
        user_content: str,
        response_model: type[T],
        temperature: float = 0.1,
    ) -> T: ...

    def count_tokens(self, text: str) -> int: ...
