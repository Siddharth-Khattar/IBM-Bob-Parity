# ABOUTME: Factory function that creates an LLM provider instance based on application settings.
# ABOUTME: Centralizes provider selection so agents remain decoupled from specific LLM implementations.

from __future__ import annotations

from app.config import Settings
from app.extraction.llm.openai_provider import OpenAIProvider
from app.extraction.llm.protocol import LLMProvider


def create_llm_provider(settings: Settings) -> LLMProvider:
    """Instantiate the configured LLM provider.

    Reads settings.llm_provider to determine which concrete adapter to build.
    Raises ValueError if the configured provider is not supported.
    """
    if settings.llm_provider == "openai":
        return OpenAIProvider(api_key=settings.llm_api_key, model=settings.llm_model)

    raise ValueError(f"Unsupported LLM provider: {settings.llm_provider!r}. Supported: 'openai'")
