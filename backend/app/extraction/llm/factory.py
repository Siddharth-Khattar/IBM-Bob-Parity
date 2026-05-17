# ABOUTME: Factory function that creates an LLM provider instance based on application settings.
# ABOUTME: Centralizes provider selection so agents remain decoupled from specific LLM implementations.

from __future__ import annotations

from app.config import Settings
from app.extraction.llm.openai_provider import OpenAIProvider
from app.extraction.llm.protocol import LLMConfigurationError, LLMProvider


def create_llm_provider(settings: Settings) -> LLMProvider:
    """Instantiate the configured LLM provider.

    Reads settings.llm_provider to determine which concrete adapter to build.
    Raises LLMConfigurationError if the configured provider is incomplete or unsupported.
    """
    if settings.llm_provider == "openai":
        if not settings.llm_api_key.strip():
            raise LLMConfigurationError("APP_LLM_API_KEY must be set when APP_LLM_PROVIDER=openai.")
        return OpenAIProvider(
            api_key=settings.llm_api_key,
            model=settings.llm_model,
            temperature=settings.llm_temperature,
            max_chunk_tokens=settings.llm_max_chunk_tokens,
        )

    raise LLMConfigurationError(f"Unsupported APP_LLM_PROVIDER {settings.llm_provider!r}. Supported providers: openai.")
