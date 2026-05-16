# ABOUTME: OpenAI LLM provider implementation using AsyncOpenAI with structured outputs.
# ABOUTME: Uses beta.chat.completions.parse() for guaranteed Pydantic-typed responses.

from __future__ import annotations

from typing import TypeVar

import tiktoken
from openai import AsyncOpenAI
from pydantic import BaseModel

from app.extraction.llm.protocol import ExtractionRefusalError

T = TypeVar("T", bound=BaseModel)


class OpenAIProvider:
    """LLM provider using the OpenAI API with structured output parsing."""

    def __init__(self, api_key: str, model: str = "gpt-4o") -> None:
        self._client = AsyncOpenAI(api_key=api_key)
        self._model = model
        self._encoding = tiktoken.encoding_for_model(model)

    async def extract(
        self,
        system_prompt: str,
        user_content: str,
        response_model: type[T],
        temperature: float = 0.1,
    ) -> T:
        """Call the OpenAI API with structured output format and return parsed response."""
        completion = await self._client.beta.chat.completions.parse(
            model=self._model,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_content},
            ],
            response_format=response_model,
            temperature=temperature,
        )
        parsed = completion.choices[0].message.parsed
        if parsed is None:
            refusal = completion.choices[0].message.refusal or "Unknown refusal"
            raise ExtractionRefusalError(refusal)
        return parsed

    def count_tokens(self, text: str) -> int:
        """Count tokens using the model's BPE encoding for precise budget tracking."""
        return len(self._encoding.encode(text))
