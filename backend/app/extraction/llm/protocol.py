# ABOUTME: Protocol definition for LLM provider adapters used by extraction agents.
# ABOUTME: Allows provider-swapping (OpenAI, Anthropic, etc.) without changing agent code.

from __future__ import annotations

from typing import Protocol, TypeVar

from pydantic import BaseModel

T = TypeVar("T", bound=BaseModel)


class LLMProviderError(Exception):
    """Base class for typed LLM provider failures surfaced to extraction orchestration."""

    kind = "provider_error"


class ExtractionRefusalError(LLMProviderError):
    """Raised when the LLM refuses to produce structured output."""

    kind = "refusal"

    def __init__(self, refusal: str) -> None:
        self.refusal = refusal
        super().__init__(f"LLM refused extraction: {refusal}")


class LLMConfigurationError(LLMProviderError):
    """Raised when the configured provider cannot be initialized safely."""

    kind = "configuration"


class LLMAuthenticationError(LLMProviderError):
    """Raised when the provider rejects credentials."""

    kind = "authentication"


class LLMRateLimitError(LLMProviderError):
    """Raised when the provider rate-limits extraction."""

    kind = "rate_limit"


class LLMTransientError(LLMProviderError):
    """Raised when a retryable provider or network failure prevents extraction."""

    kind = "transient"


class LLMProvider(Protocol):
    """Contract for LLM provider adapters. Implementations must return
    a parsed Pydantic model from the structured output response."""

    async def extract(
        self,
        system_prompt: str,
        user_content: str,
        response_model: type[T],
        temperature: float | None = None,
    ) -> T: ...

    @property
    def max_chunk_tokens(self) -> int: ...

    def count_tokens(self, text: str) -> int: ...
