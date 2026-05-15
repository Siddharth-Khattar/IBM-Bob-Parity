# ABOUTME: ASGI middleware that assigns/propagates a request id and emits a structured access log line per request.
# ABOUTME: Kept framework-light (no FastAPI imports) so it can be reused across ASGI hosts.

from __future__ import annotations

import time
import uuid
from typing import Any, cast

from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.logging import get_logger, set_request_id

REQUEST_ID_HEADER = b"x-request-id"
MAX_REQUEST_ID_LENGTH = 128
_logger = get_logger("app.access")


class RequestContextMiddleware:
    """Tags every request with a request id and emits an access log on completion."""

    def __init__(self, app: ASGIApp) -> None:
        self._app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self._app(scope, receive, send)
            return

        incoming_id = _normalise_request_id(_header_value(scope, REQUEST_ID_HEADER))
        request_id = incoming_id or uuid.uuid4().hex
        set_request_id(request_id)

        status_code = 500
        started = time.perf_counter()

        async def send_wrapper(message: Message) -> None:
            nonlocal status_code
            if message["type"] == "http.response.start":
                status_code = int(cast(int, message.get("status", 500)))
                existing = cast("list[tuple[bytes, bytes]]", message.get("headers") or [])
                headers = [(key, value) for key, value in existing if key.lower() != REQUEST_ID_HEADER]
                headers.append((REQUEST_ID_HEADER, request_id.encode("ascii")))
                cast(dict[str, Any], message)["headers"] = headers
            await send(message)

        try:
            await self._app(scope, receive, send_wrapper)
        except Exception:
            _logger.exception(
                "request_failed",
                method=scope.get("method"),
                path=scope.get("path"),
            )
            raise
        finally:
            duration_ms = round((time.perf_counter() - started) * 1000, 2)
            _logger.info(
                "request_completed",
                method=scope.get("method"),
                path=scope.get("path"),
                status=status_code,
                duration_ms=duration_ms,
            )
            set_request_id(None)


def _header_value(scope: Scope, name: bytes) -> str | None:
    for key, value in cast("list[tuple[bytes, bytes]]", scope.get("headers") or []):
        if key.lower() == name:
            return value.decode("latin-1")
    return None


def _normalise_request_id(value: str | None) -> str | None:
    if value is None or len(value) > MAX_REQUEST_ID_LENGTH:
        return None
    if not value.isascii() or not all(char.isalnum() or char in "-_." for char in value):
        return None
    return value
