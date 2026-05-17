# ABOUTME: Fan-out coordinator that runs all specialist extraction agents concurrently.
# ABOUTME: Uses asyncio.gather with return_exceptions=True to isolate agent failures.

from __future__ import annotations

import asyncio
import logging
from typing import TYPE_CHECKING

from app.extraction.agents import ALL_AGENTS, BaseExtractionAgent
from app.extraction.llm.protocol import LLMProviderError
from app.extraction.schemas import ExtractedMemory

if TYPE_CHECKING:
    from app.db.models.source_artifact import SourceArtifact
    from app.extraction.llm.protocol import LLMProvider

logger = logging.getLogger(__name__)


async def _run_single_agent(
    agent: BaseExtractionAgent,
    artifacts: list[SourceArtifact],
    provider: LLMProvider,
) -> tuple[str, list[ExtractedMemory]]:
    """Execute a single agent and return (agent_type, memories) on success.

    Exceptions propagate to asyncio.gather where return_exceptions=True catches them.
    """
    memories = await agent.extract(artifacts, provider)
    return agent.agent_type, memories


async def dispatch_extraction(
    artifacts: list[SourceArtifact],
    provider: LLMProvider,
) -> dict[str, list[ExtractedMemory]]:
    """Fan out all specialist agents concurrently and collect their results.

    Each agent runs independently; a failure in one agent does not affect others.
    Returns a dict mapping agent_type to its extracted memories. Failed agents
    are logged and excluded from results.
    """
    agents = [agent_cls() for agent_cls in ALL_AGENTS]

    tasks = [_run_single_agent(agent, artifacts, provider) for agent in agents]
    results = await asyncio.gather(*tasks, return_exceptions=True)

    collected: dict[str, list[ExtractedMemory]] = {}
    agent_tokens: dict[str, int] = {}

    for i, result in enumerate(results):
        agent = agents[i]
        if isinstance(result, BaseException):
            if isinstance(result, LLMProviderError):
                raise result
            logger.warning(
                "Agent %s failed during extraction: %s",
                agent.agent_type,
                str(result),
            )
            continue
        # result is tuple[str, list[ExtractedMemory]]
        agent_type, memories = result
        collected[agent_type] = memories
        agent_tokens[agent_type] = agent.tokens_used

    logger.info(
        "Dispatch complete: %d/%d agents succeeded, total memories: %d",
        len(collected),
        len(agents),
        sum(len(m) for m in collected.values()),
    )

    return collected


def get_agent_tokens(agents: list[BaseExtractionAgent]) -> dict[str, int]:
    """Retrieve token usage from a list of instantiated agents after extraction."""
    return {agent.agent_type: agent.tokens_used for agent in agents}
