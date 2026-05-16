# Phase 3: Extraction Pipeline - Research

**Researched:** 2026-05-17
**Domain:** LLM-powered multi-agent extraction, async orchestration, structured output parsing
**Confidence:** HIGH

## Summary

This phase transforms ingested SourceArtifact records into structured Memory records via a multi-agent extraction pipeline. Each specialist agent (Decision, Pattern, Bug Lesson, etc.) receives batched artifact payloads, produces structured outputs through GPT-4o (or a configurable provider), and persists typed memories with evidence spans and confidence scores. The pipeline integrates with the existing scan lifecycle as an in-process asyncio continuation, extending the SSE event stream with extraction-specific events.

The primary technical challenges are: (1) designing a lightweight multi-provider LLM adapter that avoids bloated dependencies while enabling provider switching, (2) managing asyncio concurrency correctly with SQLAlchemy async sessions (one session per concurrent task, never shared), and (3) chunking artifacts into token-budgeted batches for efficient LLM calls while preserving enough context for quality extraction.

**Primary recommendation:** Use the `openai` Python SDK directly as the default provider with a thin Protocol adapter layer for provider switching. Avoid litellm since its massive dependency tree (supply chain attack in March 2026) adds unacceptable risk for a demo-scale product. Token counting via `tiktoken` keeps chunks within budget. Each extraction agent gets its own DB session via `_session_factory()` following the established pattern in `scan_service.py`.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- D-01: One extraction agent per memory type with tuned prompts
- D-02: Fan-out dispatcher orchestration with asyncio
- D-03: In-process async tasks (same pattern as Phase 2 scan execution)
- D-04: Content-hash deduplication at merge step
- D-05: Relational columns + JSONB payload for Memory table
- D-06: Rule-based confidence scoring (High=2+ sources, Medium=1 source, Low=inferred)
- D-07: Core 6 memory types initially (Decision, Rejected Approach, Pattern, Bug Lesson, Convention, Risk)
- D-08: Deterministic pre-activation gate for source health validation
- D-09: Configurable multi-provider LLM adapter defaulting to GPT-4o
- D-10: System prompt per agent + structured output schema
- D-11: Artifacts grouped by source type, chunked by ~8K token budget
- D-12: Single-pass extraction, ~5-15 API calls per agent, simple async gather with error-skip
- D-13: Extraction run record per agent (agent_type, scan_id, timestamps, token counts)
- D-14: Memory detail panel shows agent badge + source chain
- D-15: Evidence spans as character offsets with denormalized snippets (~200 chars)
- D-16: SSE events extend Phase 2 pattern for extraction lifecycle

### Claude's Discretion
- Internal agent prompt engineering and few-shot example selection
- Exact token budget thresholds per chunk (within ~8K guidance)
- Memory title/summary generation formatting
- Subtype mapping rules for the 5 additional memory types to core 6

### Deferred Ideas (OUT OF SCOPE)
- Full agent orchestration DAG visualization (Phase 5 scope)
- Memory editing and manual curation (Phase 4 scope)
- Semantic search via pgvector embeddings (Phase 6 scope)
- Multi-repository memory correlation (out of scope per PROJECT.md)
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| EXTR-01 | Multi-agent extraction pipeline produces typed memory records | D-01, D-02, D-07: specialist agents per type, fan-out dispatcher, core 6 types + subtypes |
| EXTR-02 | Every memory has source-backed evidence with artifact refs, evidence spans, confidence | D-05, D-06, D-15: JSONB payload with evidence_spans array, rule-based confidence enum |
| EXTR-03 | High confidence requires explicit evidence or corroboration; missing primary sources block High | D-06, D-08: 2+ source rule for High, source health validation gate |
| EXTR-04 | Memories become active after source health checks and schema validation | D-08: deterministic pre-activation gate, fetch_status="ok" + content_hash match |
| EXTR-05 | User can inspect which agent produced each memory and from which artifacts | D-13, D-14: extraction_run records, agent_type FK on Memory |
</phase_requirements>

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| LLM API communication | API / Backend | -- | Secret keys, token budgets, structured output parsing all server-side |
| Extraction orchestration | API / Backend | -- | Fan-out dispatch, concurrent agent execution, merge step |
| Memory persistence | Database / Storage | API / Backend | PostgreSQL with JSONB payloads, relational FKs, dedup hashing |
| Confidence scoring | API / Backend | -- | Rule-based logic applied after LLM output, before persistence |
| Source health validation | API / Backend | Database / Storage | Queries SourceArtifact fetch_status and content_hash |
| SSE extraction events | API / Backend | Frontend Server | Backend emits, frontend consumes via existing SSE hook |
| Evidence span extraction | API / Backend | -- | LLM produces offsets, backend validates and stores |
| Provenance inspection | API / Backend | Frontend (Phase 5) | API endpoints expose agent + artifact linkage |

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `openai` | >=1.50.0 | GPT-4o API client with structured outputs | Official SDK, native Pydantic response_format support via `.parse()` [ASSUMED] |
| `tiktoken` | >=0.13.0 | Token counting for chunk budgeting | OpenAI's official tokenizer, exact BPE match for GPT-4o [ASSUMED] |
| `sqlalchemy[asyncio]` | >=2.0.49,<2.1 | Async ORM for Memory/ExtractionRun models | Already in stack, established patterns |
| `alembic` | >=1.17.0 | Database migrations for new tables | Already in stack |
| `pydantic` | >=2.13.4,<3 | LLM output schemas + API DTOs | Already in stack |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `httpx` | >=0.28.1 | HTTP transport for LLM providers without dedicated SDK | Anthropic provider adapter, already a dependency |
| `structlog` | >=24.4.0 | Structured logging for extraction tracing | Already in stack |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `openai` direct | `litellm` | Unified multi-provider API but massive dependency tree (1000+ transitive deps), supply chain attack history (March 2026 PyPI compromise of v1.82.7/1.82.8), overkill for demo scale [ASSUMED] |
| `openai` direct | `pydantic-ai` | Higher-level agent framework but adds opinionated patterns that conflict with hand-tuned specialist agents [ASSUMED] |
| `tiktoken` | Character-based estimation | ~4 chars/token heuristic is ~85% accurate; tiktoken gives exact counts for budget enforcement [ASSUMED] |
| Hand-rolled Protocol | `litellm` proxy | Extra infrastructure (proxy server) for a demo that only needs 2 providers max [ASSUMED] |

**Installation:**
```bash
cd backend && uv add "openai>=1.50.0" "tiktoken>=0.13.0"
```

## Package Legitimacy Audit

> slopcheck was unavailable at research time. All packages tagged `[ASSUMED]`.

| Package | Registry | Age | Downloads | Source Repo | slopcheck | Disposition |
|---------|----------|-----|-----------|-------------|-----------|-------------|
| openai | PyPI | 4+ yrs | Very high | github.com/openai/openai-python | N/A | [ASSUMED] - well-known official SDK |
| tiktoken | PyPI | 3+ yrs | Very high | github.com/openai/tiktoken | N/A | [ASSUMED] - official OpenAI tokenizer |

**Packages removed due to slopcheck [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

*All packages above are tagged `[ASSUMED]` since slopcheck was unavailable. The planner must gate each install behind a `checkpoint:human-verify` task.*

## Architecture Patterns

### System Architecture Diagram

```
                      Scan Completion (status=completed/partial)
                                    |
                                    v
                    +---------------------------+
                    |   Extraction Dispatcher   |
                    |  (fan-out coordinator)     |
                    +---------------------------+
                         |    |    |    |    |    |
                         v    v    v    v    v    v
                    +------+ +------+ +------+ +------+ +------+ +------+
                    |Decis-| |Reject| |Patt- | |Bug   | |Conv- | |Risk  |
                    |ion   | |ed    | |ern   | |Lesson| |ention| |Agent |
                    |Agent | |Agent | |Agent | |Agent | |Agent | |      |
                    +------+ +------+ +------+ +------+ +------+ +------+
                         |    |    |    |    |    |
                         v    v    v    v    v    v
                    +---------------------------+
                    |    LLM Adapter Layer       |
                    |  (Protocol: extract())     |
                    +---------------------------+
                              |
                    +---------+---------+
                    |                   |
                    v                   v
             +----------+       +----------+
             | OpenAI   |       | Anthropic|
             | GPT-4o   |       | Claude   |
             +----------+       +----------+
                              |
                              v
                    +---------------------------+
                    |      Merge Step            |
                    | - Content-hash dedup       |
                    | - Confidence scoring       |
                    | - Source health validation |
                    +---------------------------+
                              |
                              v
                    +---------------------------+
                    |   Memory Persistence       |
                    | - memories table           |
                    | - extraction_runs table    |
                    +---------------------------+
                              |
                              v
                    +---------------------------+
                    |   SSE Event Emission       |
                    | (extends scan stream)      |
                    +---------------------------+
```

### Recommended Project Structure
```
backend/app/
├── extraction/              # Extraction pipeline module
│   ├── __init__.py
│   ├── dispatcher.py        # Fan-out coordinator
│   ├── agents/              # Specialist agents
│   │   ├── __init__.py
│   │   ├── base.py          # BaseExtractionAgent ABC
│   │   ├── decision.py      # DecisionAgent
│   │   ├── rejected.py      # RejectedApproachAgent
│   │   ├── pattern.py       # PatternAgent
│   │   ├── bug_lesson.py    # BugLessonAgent
│   │   ├── convention.py    # ConventionAgent
│   │   └── risk.py          # RiskAgent
│   ├── llm/                 # LLM provider abstraction
│   │   ├── __init__.py
│   │   ├── protocol.py      # LLMProvider Protocol
│   │   ├── openai_provider.py
│   │   └── factory.py       # Provider factory from settings
│   ├── chunker.py           # Token-based artifact chunking
│   ├── merger.py            # Dedup + confidence + activation gate
│   └── schemas.py           # Pydantic models for LLM structured output
├── db/models/
│   ├── memory.py            # Memory ORM model
│   └── extraction_run.py    # ExtractionRun ORM model
├── schemas/
│   └── memory.py            # Memory API DTOs
├── api/v1/
│   └── memories.py          # GET endpoints for memory retrieval
└── services/
    └── extraction_service.py  # Top-level extraction orchestration
```

### Pattern 1: LLM Provider Protocol (Thin Adapter)
**What:** A Python Protocol defining the contract for LLM providers with a single `extract()` method
**When to use:** Any LLM call from extraction agents

```python
# Source: Design from CONTEXT.md D-09, verified pattern from openai SDK docs
from typing import Protocol, TypeVar
from pydantic import BaseModel

T = TypeVar("T", bound=BaseModel)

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
```

### Pattern 2: OpenAI Provider with Structured Outputs
**What:** The default provider implementation using OpenAI's `client.beta.chat.completions.parse()`
**When to use:** Default MVP path with GPT-4o

```python
# Source: OpenAI Python SDK docs (deepwiki.com/openai/openai-python)
from openai import AsyncOpenAI
from pydantic import BaseModel
import tiktoken

class OpenAIProvider:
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
            raise ExtractionRefusalError(completion.choices[0].message.refusal)
        return parsed

    def count_tokens(self, text: str) -> int:
        return len(self._encoding.encode(text))
```

### Pattern 3: Fan-Out Dispatch with Separate Sessions
**What:** Each agent runs concurrently via asyncio.gather but uses its own DB session
**When to use:** The extraction dispatcher coordinating all specialist agents

```python
# Source: SQLAlchemy asyncio docs + github.com/sqlalchemy/sqlalchemy/discussions/9312
import asyncio
from app.db.session import _session_factory

async def run_extraction(scan_id: str, ...) -> list[Memory]:
    """Each agent gets its own session to avoid concurrent session sharing."""
    tasks = []
    for agent in agents:
        tasks.append(
            _run_agent(agent, scan_id, artifacts, llm_provider, queue)
        )
    results = await asyncio.gather(*tasks, return_exceptions=True)
    # Filter out exceptions, log failures, proceed with successes
    ...

async def _run_agent(agent, scan_id, artifacts, provider, queue):
    """Isolated coroutine with its own DB session."""
    async with _session_factory() as db:
        try:
            memories = await agent.extract(artifacts, provider)
            # Persist extraction_run record
            run = ExtractionRun(agent_type=agent.agent_type, scan_id=scan_id, ...)
            db.add(run)
            await db.flush()
            # Emit SSE event
            await _emit_event(db, queue, scan_id, "agent_completed", {...})
            await db.commit()
            return memories
        except Exception:
            await db.rollback()
            raise
```

### Pattern 4: Token-Budgeted Chunking
**What:** Group artifacts by source type, serialize to text, split into chunks under ~8K tokens
**When to use:** Before passing artifacts to any extraction agent

```python
# Source: OpenAI cookbook (How_to_count_tokens_with_tiktoken.ipynb) + CONTEXT.md D-11
MAX_CHUNK_TOKENS = 7500  # Leave headroom for system prompt + response

def chunk_artifacts(
    artifacts: list[SourceArtifact],
    provider: LLMProvider,
    max_tokens: int = MAX_CHUNK_TOKENS,
) -> list[list[SourceArtifact]]:
    """Group artifacts into chunks that fit within the token budget."""
    chunks: list[list[SourceArtifact]] = []
    current_chunk: list[SourceArtifact] = []
    current_tokens = 0

    for artifact in artifacts:
        text = _serialize_artifact(artifact)
        token_count = provider.count_tokens(text)

        if current_tokens + token_count > max_tokens and current_chunk:
            chunks.append(current_chunk)
            current_chunk = []
            current_tokens = 0

        current_chunk.append(artifact)
        current_tokens += token_count

    if current_chunk:
        chunks.append(current_chunk)
    return chunks
```

### Pattern 5: Content-Hash Deduplication at Merge
**What:** After all agents complete, deduplicate by hashing memory type + title + summary
**When to use:** The merge step before final persistence (D-04)

```python
import hashlib
import json

def compute_memory_hash(memory_type: str, title: str, summary: str) -> str:
    """Deterministic hash for dedup. Same decision from different agents = one memory."""
    canonical = json.dumps(
        {"type": memory_type, "title": title.lower().strip(), "summary": summary.lower().strip()},
        sort_keys=True,
        ensure_ascii=False,
    )
    return hashlib.sha256(canonical.encode()).hexdigest()
```

### Anti-Patterns to Avoid
- **Shared AsyncSession across concurrent tasks:** SQLAlchemy async sessions are NOT thread-safe and NOT coroutine-safe for concurrent use. Each `asyncio.gather` branch must create its own session via `_session_factory()`. [VERIFIED: SQLAlchemy docs + GitHub discussions/9312]
- **Unbounded LLM calls without error handling:** Every `await provider.extract(...)` must be wrapped in try/except. A single LLM timeout should not kill the entire extraction. Use `return_exceptions=True` in `asyncio.gather`. [ASSUMED]
- **Storing full artifact content in evidence spans:** Evidence spans store only ~200 char snippets with character offsets (D-15). Never copy the full artifact payload into the memory JSONB.
- **Blocking on LLM responses sequentially:** Agents must fan out concurrently (D-02). Sequential agent execution would make extraction 6x slower than necessary.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Token counting | Character-length heuristic | `tiktoken` | GPT-4o uses BPE tokenization; character counts are ~15% inaccurate for mixed content [ASSUMED] |
| JSON schema for LLM output | Manual JSON Schema + regex parsing | Pydantic models with `response_format` | OpenAI SDK auto-generates strict JSON Schema from Pydantic, guarantees valid output [ASSUMED] |
| HTTP client for LLM APIs | `urllib3` / raw sockets | `openai` SDK (uses httpx internally) | Handles retries, auth headers, streaming, error types automatically [ASSUMED] |
| UUID generation | Custom ID schemes | `uuid.uuid4()` via SQLAlchemy column default | Already established pattern in all existing models |
| SSE event formatting | Custom protocol | Existing `_format_sse()` + `_emit_event()` pattern | Already battle-tested in Phase 2, reuse directly |

**Key insight:** The extraction pipeline's complexity lives in prompt engineering and orchestration logic, not in infrastructure. Every infrastructure piece (DB sessions, SSE events, hash computation, structured output parsing) already has an established pattern in the codebase or a well-maintained library.

## Common Pitfalls

### Pitfall 1: Session Sharing in asyncio.gather
**What goes wrong:** All concurrent agents share one AsyncSession, causing `InterfaceError: cannot perform operation: another operation is in progress`
**Why it happens:** SQLAlchemy async connections are single-threaded; concurrent awaits on the same connection interleave protocol messages
**How to avoid:** Each agent coroutine opens its own session via `_session_factory()` (same pattern as `run_scan`)
**Warning signs:** Intermittent DB errors under concurrent load that disappear when agents run sequentially

### Pitfall 2: LLM Structured Output Refusals
**What goes wrong:** GPT-4o sometimes refuses to extract sensitive content, returning `message.refusal` instead of `message.parsed`
**Why it happens:** Safety filters trigger on content discussing security vulnerabilities, personal data, or legal issues
**How to avoid:** Check `message.parsed is None` and inspect `message.refusal`; treat as "no memories extracted from this chunk" rather than a fatal error
**Warning signs:** Certain PR discussions about security fixes consistently produce zero memories

### Pitfall 3: Token Budget Overflow
**What goes wrong:** LLM returns `LengthFinishReasonError` because the structured output JSON could not complete within `max_tokens`
**Why it happens:** System prompt + user content + response all compete for the context window; leaving insufficient headroom for the response
**How to avoid:** Budget system prompt (~500 tokens) + user content (~7500 tokens) + leave response space (~4000 tokens). Total should stay well under the 128K context window. Set explicit `max_tokens` on the API call.
**Warning signs:** Partially parsed responses, truncated JSON structures

### Pitfall 4: Dedup Hash Collisions Across Memory Types
**What goes wrong:** A Decision and a Pattern about the same topic get deduped into one memory
**Why it happens:** Hash only includes title + summary, ignoring memory_type
**How to avoid:** Include `memory_type` in the hash computation (as shown in Pattern 5)
**Warning signs:** Fewer memories than expected after merge step; agents report producing memories that don't appear in the database

### Pitfall 5: SSE Queue Full During Long Extraction
**What goes wrong:** Extraction events are dropped because the SSE queue (maxsize=50) fills up
**Why it happens:** If the browser is not connected or is slow to consume events, the queue backs up
**How to avoid:** Use `put_nowait` with a fallback log warning (already the pattern in `_emit_event`). Events are persisted to `scan_events` table regardless; dropped queue messages only affect real-time display, not durability
**Warning signs:** Frontend shows incomplete extraction progress; events appear in DB but were not streamed live

### Pitfall 6: Extraction Runs After Partial Scan
**What goes wrong:** Extraction processes artifacts from failed source types that have `fetch_status="failed"`
**Why it happens:** Query fetches all artifacts for the scan without filtering by health
**How to avoid:** Filter: `WHERE scan_id = :id AND fetch_status = 'ok'` when loading artifacts for extraction. This also satisfies D-08 (source health validation gate).
**Warning signs:** Memories reference artifacts that have no valid payload content

## Code Examples

### Memory ORM Model (D-05)
```python
# Source: Established patterns from source_artifact.py + CONTEXT.md D-05
import uuid
from datetime import datetime
from enum import StrEnum

from sqlalchemy import DateTime, ForeignKey, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.ext.mutable import MutableDict
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class MemoryType(StrEnum):
    DECISION = "decision"
    REJECTED_APPROACH = "rejected_approach"
    PATTERN = "pattern"
    BUG_LESSON = "bug_lesson"
    CONVENTION = "convention"
    RISK = "risk"


class ConfidenceLevel(StrEnum):
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"


class MemoryStatus(StrEnum):
    CANDIDATE = "candidate"
    ACTIVE = "active"
    DISMISSED = "dismissed"


class Memory(Base):
    __tablename__ = "memories"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    repository_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("repositories.id"), nullable=False)
    scan_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("scans.id"), nullable=False)
    extraction_run_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("extraction_runs.id"), nullable=False
    )
    memory_type: Mapped[str] = mapped_column(String(32), nullable=False)
    subtype: Mapped[str | None] = mapped_column(String(64), nullable=True)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default=MemoryStatus.CANDIDATE)
    confidence_level: Mapped[str] = mapped_column(String(8), nullable=False)
    confidence_reasoning: Mapped[str] = mapped_column(Text, nullable=False)
    content_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    payload: Mapped[dict] = mapped_column(MutableDict.as_mutable(JSONB), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
```

### ExtractionRun ORM Model (D-13)
```python
# Source: CONTEXT.md D-13
class ExtractionRun(Base):
    __tablename__ = "extraction_runs"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    scan_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("scans.id"), nullable=False)
    agent_type: Mapped[str] = mapped_column(String(32), nullable=False)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    memories_produced: Mapped[int] = mapped_column(nullable=False, default=0)
    tokens_used: Mapped[int] = mapped_column(nullable=False, default=0)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
```

### LLM Structured Output Schema for Extraction (D-10, D-15)
```python
# Source: OpenAI structured output Pydantic pattern
from pydantic import BaseModel, Field

class EvidenceSpan(BaseModel):
    """A single evidence span linking a memory to its source artifact."""
    artifact_id: str = Field(description="UUID of the source artifact")
    field_path: str = Field(description="JSON path within the artifact payload, e.g. 'body' or 'comments[0].text'")
    start_offset: int = Field(description="Character start offset in the field value")
    end_offset: int = Field(description="Character end offset in the field value")
    snippet: str = Field(description="The quoted text (max ~200 chars)")

class ExtractedMemory(BaseModel):
    """Schema returned by the LLM for each extracted memory."""
    title: str = Field(description="Concise title for the memory (5-15 words)")
    summary: str = Field(description="One-paragraph explanation of the memory")
    confidence: str = Field(description="high, medium, or low")
    confidence_reasoning: str = Field(description="Why this confidence level was assigned")
    evidence_spans: list[EvidenceSpan] = Field(description="Source references with character offsets")
    rationale: str = Field(description="Why this qualifies as this memory type")

class ExtractionResult(BaseModel):
    """Top-level schema the LLM must produce per chunk."""
    memories: list[ExtractedMemory] = Field(
        description="All memories of this type found in the provided artifacts. Empty list if none found."
    )
```

### Settings Extension for LLM Config (D-09)
```python
# Source: Existing backend/app/config.py pattern
# Added to Settings class:
    llm_provider: str = Field(default="openai", description="LLM provider: openai, anthropic")
    llm_model: str = Field(default="gpt-4o", description="Model name for extraction")
    llm_api_key: str = Field(default="", description="API key for the configured LLM provider")
    llm_temperature: float = Field(default=0.1, description="Temperature for extraction calls")
    llm_max_chunk_tokens: int = Field(default=7500, description="Max tokens per artifact chunk")
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| JSON mode (`response_format: {type: "json_object"}`) | Structured Outputs with Pydantic (`response_format=MyModel`) | Aug 2024 (OpenAI) | Guaranteed schema compliance, no post-parse validation needed [ASSUMED] |
| Manual JSON parsing from LLM text | `client.beta.chat.completions.parse()` returns typed objects | Aug 2024 (OpenAI SDK) | Eliminates regex parsing, handles refusals cleanly [ASSUMED] |
| `litellm` for multi-provider | Thin Protocol adapter + direct SDK usage | 2025-2026 | Avoids supply chain risk (litellm PyPI compromise March 2026), reduces deps [ASSUMED] |
| Function calling for structured extraction | `response_format` with strict JSON Schema | Nov 2024+ | response_format is cleaner for "return this schema" vs function calling for "call this tool" [ASSUMED] |
| Anthropic: tool_use for structured output | Anthropic Structured Outputs beta (Nov 2025) | Nov 2025 | Native `output_format` parameter with JSON Schema enforcement [ASSUMED] |

**Deprecated/outdated:**
- `openai.ChatCompletion.create()` (old SDK < v1.0): Replaced by `client.chat.completions.create()` / `.parse()`
- Manual JSON Schema in `response_format` dict: Superseded by passing Pydantic model directly to `response_format` parameter

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `openai` Python SDK >=1.50.0 supports `client.beta.chat.completions.parse()` with Pydantic models | Standard Stack, Code Examples | Would need to use older JSON mode or function calling approach |
| A2 | `tiktoken` 0.13.0 supports GPT-4o encoding (`o200k_base`) | Standard Stack | Would need to use character estimation instead |
| A3 | litellm had a supply chain attack on PyPI in March 2026 (v1.82.7/1.82.8) | Alternatives Considered | If false, litellm could be reconsidered; still a large dependency |
| A4 | Anthropic's structured output beta (Nov 2025) uses `output_format` parameter | State of the Art | Anthropic adapter would need to use tool_use pattern instead |
| A5 | GPT-4o context window is 128K tokens | Common Pitfalls | Token budget calculations would need adjustment |
| A6 | AsyncOpenAI supports the same `.beta.chat.completions.parse()` as sync client | Code Examples | Would need sync calls in thread pool instead |

## Open Questions

1. **Exact openai SDK version for `beta.chat.completions.parse()` with Pydantic**
   - What we know: Feature launched Aug 2024, available in SDK >=1.x
   - What's unclear: Whether the minimum version is 1.40.0 or 1.50.0
   - Recommendation: Pin `>=1.50.0` as a safe lower bound; verify at install time

2. **Anthropic adapter priority**
   - What we know: D-09 says "configurable multi-provider" from day one
   - What's unclear: Whether Anthropic provider needs to work in Phase 3 or just the interface
   - Recommendation: Implement the Protocol + OpenAI adapter. Anthropic adapter can be a stub that raises NotImplementedError, wired up in Phase 4+

3. **Extraction trigger mechanism**
   - What we know: Extraction runs after scan completion (per CONTEXT.md integration points)
   - What's unclear: Whether extraction auto-starts after scan_complete event or requires a separate API trigger
   - Recommendation: Auto-trigger from within `run_scan` after the scan_complete event. The user already initiated the scan; extraction is the next step in the pipeline, not a separate user action.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Python 3.13 | Backend runtime | Yes | 3.13.11 | -- |
| PostgreSQL | Memory/ExtractionRun storage | Yes (docker compose) | -- | aiosqlite for tests |
| OpenAI API key | LLM extraction calls | No (env var needed) | -- | Must be configured via APP_LLM_API_KEY |
| `uv` package manager | Backend dependency install | Yes | -- | -- |

**Missing dependencies with no fallback:**
- OpenAI API key must be provided at runtime (`APP_LLM_API_KEY`). Extraction cannot function without it.

**Missing dependencies with fallback:**
- PostgreSQL not running locally is fine since docker compose provides it; tests use aiosqlite.

## Project Constraints (from CLAUDE.md)

- **No `any` types:** All LLM response schemas must use strict Pydantic typing; never `dict[str, Any]` for payload fields exposed to users
- **ABOUTME comments:** All new core files must start with 2-line ABOUTME comment
- **Snake_case modules:** All new Python files use snake_case naming
- **No Co-Author in commits:** Never include Co-Author line
- **Services layer:** Business logic lives in services, not routes
- **Session contract:** Services never call `session.commit()` -- except background tasks that own their own session (established pattern in `run_scan`)
- **Ruff + Pyright:** All code must pass `make lint` and `make typecheck`
- **Module layout:** Models in `backend/app/db/models/`, DTOs in `backend/app/schemas/`, routes in `backend/app/api/v1/`, services in `backend/app/services/`
- **Register models in `__init__.py`:** New ORM models must be imported in `backend/app/db/models/__init__.py` for Alembic autogenerate

## Sources

### Primary (HIGH confidence)
- SQLAlchemy async documentation: https://docs.sqlalchemy.org/en/20/orm/extensions/asyncio.html - session-per-task pattern
- SQLAlchemy GitHub Discussion #9312: https://github.com/sqlalchemy/sqlalchemy/discussions/9312 - asyncio.gather session sharing pitfall
- Existing codebase patterns: `backend/app/services/scan_service.py`, `backend/app/db/models/source_artifact.py`

### Secondary (MEDIUM confidence)
- OpenAI Python SDK structured outputs: https://deepwiki.com/openai/openai-python/4.1.3-parsed-responses-and-structured-outputs - parse() API pattern
- OpenAI structured outputs guide: https://platform.openai.com/docs/guides/structured-outputs - Pydantic model response_format
- LiteLLM structured outputs: https://docs.litellm.ai/docs/completion/json_mode - provider abstraction pattern
- tiktoken GitHub: https://github.com/openai/tiktoken - token counting
- PyPI openai: https://pypi.org/project/openai/ - version 2.37.0 confirmed
- PyPI tiktoken: https://pypi.org/project/tiktoken/ - version 0.13.0 confirmed

### Tertiary (LOW confidence)
- LiteLLM supply chain attack (March 2026): https://relayplane.com/blog/litellm-alternatives-supply-chain-attack - reported by RelayPlane
- Anthropic structured outputs beta: https://platform.claude.com/docs/en/build-with-claude/structured-outputs - Nov 2025 launch

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - OpenAI SDK and tiktoken are well-established, patterns verified against docs
- Architecture: HIGH - Follows established codebase patterns (session lifecycle, SSE events, JSONB payloads)
- Pitfalls: HIGH - SQLAlchemy async session sharing is a documented, verified footgun
- LLM API specifics: MEDIUM - Exact SDK versions and API surfaces may have shifted since training

**Research date:** 2026-05-17
**Valid until:** 2026-06-17 (stable domain; OpenAI SDK evolves but backward-compatible)
