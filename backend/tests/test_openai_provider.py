# ABOUTME: Tests OpenAI provider adapter behavior and provider factory configuration errors.
# ABOUTME: Covers Responses API structured parsing and missing local API key handling.

from __future__ import annotations

from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from pydantic import BaseModel

from app.config import Settings
from app.extraction.llm import openai_provider
from app.extraction.llm.factory import create_llm_provider
from app.extraction.llm.protocol import LLMConfigurationError


class ParsedPayload(BaseModel):
    value: str


class FakeParsedResponse:
    def __init__(self, parsed: ParsedPayload) -> None:
        self.output_parsed = parsed
        self.output = []


class FakeResponses:
    def __init__(self, parsed: ParsedPayload) -> None:
        self.parse = AsyncMock(return_value=FakeParsedResponse(parsed))


class FakeClient:
    def __init__(self, api_key: str) -> None:
        self.api_key = api_key
        self.responses = FakeResponses(ParsedPayload(value="ok"))


@pytest.mark.anyio
async def test_openai_provider_uses_responses_parse_with_text_format(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    fake_client = FakeClient(api_key="test-key")
    monkeypatch.setattr(openai_provider, "AsyncOpenAI", lambda api_key: fake_client)
    monkeypatch.setattr(openai_provider.tiktoken, "encoding_for_model", lambda _model: SimpleNamespace(encode=list))

    provider = openai_provider.OpenAIProvider(
        api_key="test-key",
        model="gpt-5.4-mini",
        max_chunk_tokens=1234,
    )

    parsed = await provider.extract(
        system_prompt="Extract memories.",
        user_content="artifact payload",
        response_model=ParsedPayload,
        temperature=0.2,
    )

    assert parsed == ParsedPayload(value="ok")
    assert provider.max_chunk_tokens == 1234
    fake_client.responses.parse.assert_awaited_once_with(
        model="gpt-5.4-mini",
        instructions="Extract memories.",
        input="artifact payload",
        text_format=ParsedPayload,
        temperature=0.2,
        store=False,
    )


def test_create_llm_provider_requires_openai_api_key() -> None:
    settings = Settings(
        database_url="sqlite+aiosqlite:///test.db",
        llm_provider="openai",
        llm_api_key="",
    )

    with pytest.raises(LLMConfigurationError, match="APP_LLM_API_KEY"):
        create_llm_provider(settings)
