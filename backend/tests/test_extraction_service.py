# ABOUTME: Tests extraction orchestration failure events for provider setup and API failures.
# ABOUTME: Uses a lightweight async session double so SSE behavior is verified without a database.

from __future__ import annotations

import asyncio
from types import SimpleNamespace
from typing import Any
from uuid import uuid4

import pytest

from app.extraction.llm.protocol import LLMConfigurationError
from app.services import extraction_service


class FakeScalarResult:
    def __init__(self, artifacts: list[object]) -> None:
        self._artifacts = artifacts

    def all(self) -> list[object]:
        return self._artifacts


class FakeExecuteResult:
    def __init__(self, artifacts: list[object]) -> None:
        self._artifacts = artifacts

    def scalars(self) -> FakeScalarResult:
        return FakeScalarResult(self._artifacts)


class FakeSession:
    def __init__(self, artifacts: list[object], emitted: list[tuple[str, dict[str, Any]]]) -> None:
        self._artifacts = artifacts
        self._emitted = emitted

    async def __aenter__(self) -> FakeSession:
        return self

    async def __aexit__(self, *_args: object) -> None:
        return None

    def add(self, item: object) -> None:
        event_type = getattr(item, "event_type", None)
        payload = getattr(item, "payload", None)
        if isinstance(event_type, str) and isinstance(payload, dict):
            self._emitted.append((event_type, payload))

    async def execute(self, _statement: object) -> FakeExecuteResult:
        return FakeExecuteResult(self._artifacts)

    async def flush(self) -> None:
        return None

    async def commit(self) -> None:
        return None

    async def rollback(self) -> None:
        return None


class FakeSessionFactory:
    def __init__(self, artifacts: list[object], emitted: list[tuple[str, dict[str, Any]]]) -> None:
        self._artifacts = artifacts
        self._emitted = emitted

    def __call__(self) -> FakeSession:
        return FakeSession(self._artifacts, self._emitted)


@pytest.mark.anyio
async def test_run_extraction_emits_extraction_failed_for_provider_setup_failure(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    emitted: list[tuple[str, dict[str, Any]]] = []
    artifact = SimpleNamespace(id=uuid4(), fetch_status="ok")
    queue: asyncio.Queue[object] = asyncio.Queue()
    monkeypatch.setattr(
        "app.db.session._session_factory",
        FakeSessionFactory([artifact], emitted),
    )

    def raise_configuration_error(_settings: object) -> object:
        raise LLMConfigurationError("APP_LLM_API_KEY must be set when APP_LLM_PROVIDER=openai.")

    monkeypatch.setattr(extraction_service, "create_llm_provider", raise_configuration_error)

    await extraction_service.run_extraction(str(uuid4()), str(uuid4()), queue)

    assert emitted[-1] == (
        "extraction_failed",
        {
            "error_type": "configuration",
            "error_message": "APP_LLM_API_KEY must be set when APP_LLM_PROVIDER=openai.",
        },
    )
    queued_events = []
    while not queue.empty():
        queued_events.append(await queue.get())
    assert queued_events[-1]["event_type"] == "extraction_failed"
