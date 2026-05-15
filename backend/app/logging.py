# ABOUTME: Central structlog configuration plus a contextvar-backed request-id binding.
# ABOUTME: Routes stdlib logging (including uvicorn) through structlog so every line is single-line JSON in prod.

from __future__ import annotations

import logging
import sys
from contextvars import ContextVar
from typing import cast

import structlog
from structlog.types import EventDict, Processor

from app.config import LogFormat, Settings

_request_id_var: ContextVar[str | None] = ContextVar("app_request_id", default=None)


def set_request_id(request_id: str | None) -> None:
    _request_id_var.set(request_id)


def get_request_id() -> str | None:
    return _request_id_var.get()


def _inject_request_id(_: object, __: str, event_dict: EventDict) -> EventDict:
    request_id = _request_id_var.get()
    if request_id is not None:
        event_dict.setdefault("request_id", request_id)
    return event_dict


def _rename_event_to_message(_: object, __: str, event_dict: EventDict) -> EventDict:
    # Cloud Logging maps the `message` field into the top-level summary.
    event_dict["message"] = event_dict.pop("event", "")
    return event_dict


def _add_severity(_: object, method_name: str, event_dict: EventDict) -> EventDict:
    # Cloud Logging honors a `severity` field; structlog already passes `level`.
    level = event_dict.get("level") or method_name
    event_dict["severity"] = level.upper()
    return event_dict


def configure_logging(settings: Settings) -> None:
    """Configure structlog + stdlib logging exactly once.

    Safe to call multiple times (e.g. during tests); each invocation resets
    handlers so we do not stack duplicates.
    """

    shared_processors: list[Processor] = [
        structlog.contextvars.merge_contextvars,
        structlog.processors.add_log_level,
        structlog.processors.TimeStamper(fmt="iso", utc=True),
        _inject_request_id,
    ]

    renderer: Processor
    if settings.log_format is LogFormat.CONSOLE:
        renderer = structlog.dev.ConsoleRenderer(colors=sys.stderr.isatty())
    else:
        shared_processors.extend([_add_severity, _rename_event_to_message])
        renderer = structlog.processors.JSONRenderer()

    structlog.configure(
        processors=[
            *shared_processors,
            structlog.processors.StackInfoRenderer(),
            structlog.processors.format_exc_info,
            renderer,
        ],
        wrapper_class=structlog.make_filtering_bound_logger(
            logging.getLevelNamesMapping().get(settings.log_level.upper(), logging.INFO)
        ),
        logger_factory=structlog.PrintLoggerFactory(),
        cache_logger_on_first_use=True,
    )

    # Bridge stdlib logging (including uvicorn.access / uvicorn.error) through structlog.
    handler = logging.StreamHandler()
    handler.setFormatter(
        structlog.stdlib.ProcessorFormatter(
            processor=renderer,
            foreign_pre_chain=shared_processors,
        )
    )

    root_logger = logging.getLogger()
    root_logger.handlers = [handler]
    root_logger.setLevel(settings.log_level.upper())

    for noisy in ("uvicorn", "uvicorn.error", "uvicorn.access"):
        logger = logging.getLogger(noisy)
        logger.handlers = []
        logger.propagate = True


def get_logger(name: str | None = None) -> structlog.stdlib.BoundLogger:
    logger = structlog.get_logger(name) if name else structlog.get_logger()
    return cast("structlog.stdlib.BoundLogger", logger)
