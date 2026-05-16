# ABOUTME: Pydantic models defining the structured output contract between LLM and extraction agents.
# ABOUTME: These schemas are passed as response_model to the LLM provider for guaranteed typed responses.

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class EvidenceSpan(BaseModel):
    """A single evidence span linking a memory to its source artifact."""

    artifact_id: str = Field(description="UUID of the source artifact")
    field_path: str = Field(description="JSON path within the artifact payload, e.g. 'body' or 'comments[0].text'")
    start_offset: int = Field(description="Character start offset in the field value")
    end_offset: int = Field(description="Character end offset in the field value")
    snippet: str = Field(max_length=250, description="The quoted text (max ~200 chars)")


class ExtractedMemory(BaseModel):
    """Schema returned by the LLM for each extracted memory."""

    title: str = Field(description="Concise title for the memory (5-15 words)")
    summary: str = Field(description="One-paragraph explanation of the memory")
    confidence: Literal["high", "medium", "low"] = Field(description="Confidence level assignment")
    confidence_reasoning: str = Field(description="Why this confidence level was assigned")
    evidence_spans: list[EvidenceSpan] = Field(description="Source references with character offsets")
    rationale: str = Field(description="Why this qualifies as this memory type")


class ExtractionResult(BaseModel):
    """Top-level schema the LLM must produce per chunk."""

    memories: list[ExtractedMemory] = Field(
        description="All memories of this type found in the provided artifacts. Empty list if none found."
    )
