# ABOUTME: OpenAI LLM provider implementation using AsyncOpenAI with Responses structured outputs.
# ABOUTME: Maps OpenAI SDK failures into typed provider errors for extraction orchestration.

from __future__ import annotations

from typing import TypeVar

import tiktoken
from openai import APIConnectionError, APIStatusError, AsyncOpenAI, AuthenticationError, RateLimitError
from openai.types.responses.parsed_response import ParsedResponse
from pydantic import BaseModel

from app.extraction.llm.protocol import (
    ExtractionRefusalError,
    LLMAuthenticationError,
    LLMRateLimitError,
    LLMTransientError,
)

T = TypeVar("T", bound=BaseModel)


class OpenAIProvider:
    """LLM provider using the OpenAI API with structured output parsing."""

    def __init__(
        self,
        api_key: str,
        model: str = "gpt-5.4-mini",
        temperature: float = 0.1,
        max_chunk_tokens: int = 7500,
    ) -> None:
        self._client = AsyncOpenAI(api_key=api_key)
        self._model = model
        self._temperature = temperature
        self._max_chunk_tokens = max_chunk_tokens
        try:
            self._encoding = tiktoken.encoding_for_model(model)
        except KeyError:
            self._encoding = tiktoken.get_encoding("o200k_base")

    async def extract(
        self,
        system_prompt: str,
        user_content: str,
        response_model: type[T],
        temperature: float | None = None,
    ) -> T:
        """Call the OpenAI API with structured output format and return parsed response."""
        try:
            response: ParsedResponse[T] = await self._client.responses.parse(
                model=self._model,
                instructions=system_prompt,
                input=user_content,
                text_format=response_model,
                temperature=temperature if temperature is not None else self._temperature,
                store=False,
            )
        except AuthenticationError as exc:
            raise LLMAuthenticationError("OpenAI rejected APP_LLM_API_KEY credentials.") from exc
        except RateLimitError as exc:
            raise LLMRateLimitError("OpenAI rate limit exceeded during extraction.") from exc
        except APIConnectionError as exc:
            raise LLMTransientError("OpenAI connection failed during extraction.") from exc
        except APIStatusError as exc:
            if exc.status_code >= 500:
                raise LLMTransientError(f"OpenAI returned transient status {exc.status_code}.") from exc
            raise

        parsed = response.output_parsed
        if parsed is None:
            refusal = _extract_refusal(response) or "OpenAI returned no parsed structured output."
            raise ExtractionRefusalError(refusal)
        return parsed

    @property
    def max_chunk_tokens(self) -> int:
        return self._max_chunk_tokens

    def count_tokens(self, text: str) -> int:
        """Count tokens using the model's BPE encoding for precise budget tracking."""
        return len(self._encoding.encode(text))


def _extract_refusal[TResponse: BaseModel](response: ParsedResponse[TResponse]) -> str | None:
    """Find the first refusal string in a parsed Responses API payload."""
    for output in response.output:
        if output.type != "message":
            continue
        for content in output.content:
            if content.type == "refusal":
                return content.refusal
    return None
