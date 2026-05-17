# ABOUTME: State machine and action handler for memory curation lifecycle.
# ABOUTME: Validates transitions, applies mutations (dismiss, flag, confirm, edit, supersede, merge, unmerge).

from __future__ import annotations

import uuid
from datetime import UTC, datetime
from typing import TYPE_CHECKING

from sqlalchemy import select

from app.db.models.memory import Memory, MemoryStatus
from app.logging import get_logger
from app.schemas.memory import (
    ConfirmAction,
    DismissAction,
    EditAction,
    FlagAction,
    MergeAction,
    SupersedeAction,
    UnmergeAction,
)

if TYPE_CHECKING:
    from sqlalchemy.ext.asyncio import AsyncSession

    from app.schemas.memory import MemoryAction

_logger = get_logger("app.services.memory_curation")

# Valid transitions: action -> {from_status -> to_status}
# Each action defines which source statuses are permitted and what they transition to.
VALID_TRANSITIONS: dict[str, dict[str, str]] = {
    "dismiss": {
        MemoryStatus.CANDIDATE: MemoryStatus.DISMISSED,
        MemoryStatus.ACTIVE: MemoryStatus.DISMISSED,
        MemoryStatus.FLAGGED: MemoryStatus.DISMISSED,
    },
    "flag": {
        MemoryStatus.CANDIDATE: MemoryStatus.FLAGGED,
        MemoryStatus.ACTIVE: MemoryStatus.FLAGGED,
    },
    "confirm": {
        MemoryStatus.CANDIDATE: MemoryStatus.CONFIRMED,
        MemoryStatus.ACTIVE: MemoryStatus.CONFIRMED,
        MemoryStatus.FLAGGED: MemoryStatus.CONFIRMED,
    },
    "edit": {
        MemoryStatus.CANDIDATE: MemoryStatus.ACTIVE,
        MemoryStatus.ACTIVE: MemoryStatus.ACTIVE,
        MemoryStatus.CONFIRMED: MemoryStatus.CONFIRMED,
        MemoryStatus.FLAGGED: MemoryStatus.ACTIVE,
    },
    "supersede": {
        MemoryStatus.CANDIDATE: MemoryStatus.DISMISSED,
        MemoryStatus.ACTIVE: MemoryStatus.DISMISSED,
        MemoryStatus.FLAGGED: MemoryStatus.DISMISSED,
    },
    "merge": {
        MemoryStatus.CANDIDATE: MemoryStatus.DISMISSED,
        MemoryStatus.ACTIVE: MemoryStatus.DISMISSED,
        MemoryStatus.FLAGGED: MemoryStatus.DISMISSED,
    },
    "unmerge": {
        MemoryStatus.DISMISSED: MemoryStatus.CANDIDATE,
    },
}


class InvalidTransitionError(Exception):
    """Raised when an action cannot be applied to a memory in its current status."""

    def __init__(self, action: str, current_status: str) -> None:
        self.action = action
        self.current_status = current_status
        super().__init__(f"Cannot apply '{action}' to memory with status '{current_status}'")


def validate_transition(action: str, current_status: str) -> str:
    """Return the target status for a valid transition, or raise InvalidTransitionError."""
    action_map = VALID_TRANSITIONS.get(action)
    if action_map is None:
        raise InvalidTransitionError(action, current_status)
    target = action_map.get(current_status)
    if target is None:
        raise InvalidTransitionError(action, current_status)
    return target


async def apply_action(
    memory: Memory,
    action: MemoryAction,
    db: AsyncSession,
) -> Memory:
    """Apply a curation action to a memory, mutating state and fields as needed.

    The caller is responsible for committing the session after this function returns.
    """
    action_name = action.action
    target_status = validate_transition(action_name, memory.status)

    if isinstance(action, (DismissAction, FlagAction, ConfirmAction)):
        memory.status = target_status

    elif isinstance(action, EditAction):
        if action.title is not None:
            memory.title = action.title
        if action.summary is not None:
            memory.summary = action.summary
        memory.edited_at = datetime.now(UTC)
        memory.status = target_status

    elif isinstance(action, SupersedeAction):
        # The memory being acted on is superseded by a newer one
        memory.superseded_by = action.superseded_by_id
        memory.status = target_status

    elif isinstance(action, MergeAction):
        # This memory is absorbed into the target; mark it as dismissed
        memory.superseded_by = action.target_id
        memory.status = target_status

    elif isinstance(action, UnmergeAction):
        # Reverse a previous merge: clear superseded_by and restore to CANDIDATE
        # Verify this memory was actually merged (has superseded_by set)
        if memory.superseded_by is None:
            raise InvalidTransitionError(action_name, memory.status)
        # Restore the target memory reference before clearing
        prev_target_id = memory.superseded_by
        memory.superseded_by = None
        memory.status = target_status
        _logger.info(
            "memory_unmerged",
            memory_id=str(memory.id),
            previously_merged_into=str(prev_target_id),
        )

    db.add(memory)
    _logger.info(
        "memory_action_applied",
        memory_id=str(memory.id),
        action=action_name,
        new_status=memory.status,
    )
    return memory


async def get_memory_for_session(
    memory_id: uuid.UUID,
    session_id: uuid.UUID,
    db: AsyncSession,
) -> Memory | None:
    """Load a memory verifying ownership through scan -> repository -> session chain."""
    from app.db.models.repository import Repository
    from app.db.models.scan import Scan

    result = await db.execute(
        select(Memory)
        .join(Scan, Memory.scan_id == Scan.id)
        .join(Repository, Scan.repository_id == Repository.id)
        .where(
            Memory.id == memory_id,
            Repository.session_id == session_id,
        )
    )
    return result.scalar_one_or_none()


async def bulk_apply_actions(
    memory_ids: list[uuid.UUID],
    action: MemoryAction,
    session_id: uuid.UUID,
    db: AsyncSession,
) -> list[tuple[uuid.UUID, Memory | None, str | None]]:
    """Apply a curation action to multiple memories, collecting per-item outcomes.

    Returns a list of (memory_id, updated_memory_or_none, error_message_or_none).
    The caller is responsible for committing the session after this function returns.
    """
    results: list[tuple[uuid.UUID, Memory | None, str | None]] = []

    for mid in memory_ids:
        memory = await get_memory_for_session(mid, session_id, db)
        if memory is None:
            results.append((mid, None, "Memory not found or access denied."))
            continue

        try:
            updated = await apply_action(memory, action, db)
            results.append((mid, updated, None))
        except InvalidTransitionError as exc:
            results.append((mid, None, str(exc)))

    return results
