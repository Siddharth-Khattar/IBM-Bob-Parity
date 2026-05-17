# ABOUTME: Token-budgeted artifact chunking for LLM extraction calls.
# ABOUTME: Groups SourceArtifacts into batches that fit within the configured token budget.

from __future__ import annotations

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from app.db.models.source_artifact import SourceArtifact
    from app.extraction.llm.protocol import LLMProvider

MAX_CHUNK_TOKENS = 7500


def serialize_artifact(artifact: SourceArtifact) -> str:
    """Produce a text representation of an artifact combining metadata and payload fields.

    Extracts title, body, and comments from the JSONB payload when present,
    yielding a human-readable block suitable for LLM consumption.
    """
    lines: list[str] = [
        f"=== Artifact [{artifact.source_type}] ===",
        f"ID: {artifact.id}",
        f"External ID: {artifact.external_id}",
        f"URL: {artifact.url}",
    ]

    payload = artifact.payload or {}

    if title := payload.get("title"):
        lines.append(f"Title: {title}")

    if body := payload.get("body"):
        lines.append(f"Body:\n{body}")

    if comments := payload.get("comments"):
        lines.append("Comments:")
        for i, comment in enumerate(comments):
            if isinstance(comment, dict):
                author = comment.get("author", "unknown")
                text = comment.get("body") or comment.get("text", "")
                lines.append(f"  [{i}] {author}: {text}")
            elif isinstance(comment, str):
                lines.append(f"  [{i}]: {comment}")

    if diff_stats := payload.get("diff_stats"):
        lines.append(f"Diff stats: {diff_stats}")

    lines.append("")
    return "\n".join(lines)


def chunk_artifacts(
    artifacts: list[SourceArtifact],
    provider: LLMProvider,
    max_tokens: int | None = None,
) -> list[list[SourceArtifact]]:
    """Group artifacts into chunks that fit within the token budget.

    Uses a greedy packing algorithm: appends each artifact to the current chunk
    until the budget would be exceeded, then starts a new chunk.
    """
    chunks: list[list[SourceArtifact]] = []
    current_chunk: list[SourceArtifact] = []
    current_tokens = 0
    token_budget = max_tokens if max_tokens is not None else provider.max_chunk_tokens

    for artifact in artifacts:
        text = serialize_artifact(artifact)
        token_count = provider.count_tokens(text)

        # If adding this artifact would exceed the budget and we already have items, flush
        if current_tokens + token_count > token_budget and current_chunk:
            chunks.append(current_chunk)
            current_chunk = []
            current_tokens = 0

        current_chunk.append(artifact)
        current_tokens += token_count

    if current_chunk:
        chunks.append(current_chunk)

    return chunks
