# syntax=docker/dockerfile:1.9
# ABOUTME: Multi-stage build for the FastAPI backend. Uses uv + BuildKit cache mounts for fast, deterministic installs.

ARG PYTHON_VERSION=3.13
ARG UV_VERSION=0.11.8

###############################################################################
# Stage 0 — uv: alias the uv image so the builder stage can COPY --from=uv.   #
# BuildKit reliably expands ARGs in FROM directives, but not in COPY --from   #
# references that target a registry image; this alias sidesteps that.         #
###############################################################################
FROM ghcr.io/astral-sh/uv:${UV_VERSION} AS uv

###############################################################################
# Stage 1 — builder: resolve + install dependencies into a relocatable .venv  #
###############################################################################
FROM python:${PYTHON_VERSION}-slim-trixie AS builder

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_LINK_MODE=copy \
    UV_COMPILE_BYTECODE=1 \
    UV_PYTHON_DOWNLOADS=never \
    UV_PROJECT_ENVIRONMENT=/app/.venv

COPY --from=uv /uv /uvx /usr/local/bin/

WORKDIR /app

# Dependency resolution runs against bind-mounted manifests so they never land
# in an image layer, and the uv cache mount (stable id=app-uv-cache) persists
# across builds both locally and in CI (via docker-bake.hcl + GHA cache).
RUN --mount=type=cache,id=app-uv-cache,target=/root/.cache/uv \
    --mount=type=bind,source=pyproject.toml,target=pyproject.toml \
    --mount=type=bind,source=uv.lock,target=uv.lock \
    --mount=type=bind,source=README.md,target=README.md \
    uv sync --frozen --no-dev --no-install-project

# Copy only the source tree, then install the project non-editably so the venv
# is fully self-contained (no references back to the build context).
COPY app ./app
COPY alembic.ini ./alembic.ini
RUN --mount=type=cache,id=app-uv-cache,target=/root/.cache/uv \
    --mount=type=bind,source=pyproject.toml,target=pyproject.toml \
    --mount=type=bind,source=uv.lock,target=uv.lock \
    --mount=type=bind,source=README.md,target=README.md \
    uv sync --frozen --no-dev --no-editable

###############################################################################
# Stage 2 — runtime: minimal image, non-root, honors Cloud Run $PORT          #
###############################################################################
FROM python:${PYTHON_VERSION}-slim-trixie AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH="/app/.venv/bin:$PATH" \
    PORT=8000

# Create an unprivileged runtime user.
RUN groupadd --system --gid 1001 app \
    && useradd --system --uid 1001 --gid app --home /app --shell /usr/sbin/nologin app

WORKDIR /app

COPY --from=builder --chown=app:app /app/.venv /app/.venv
COPY --chown=app:app app ./app
COPY --chown=app:app alembic.ini ./alembic.ini

USER app
EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
    CMD python -c "import urllib.request, os; urllib.request.urlopen(f'http://127.0.0.1:{os.environ.get(\"PORT\", \"8000\")}/healthz').read()" \
    || exit 1

CMD ["sh", "-c", "exec uvicorn app.main:create_app --factory --host 0.0.0.0 --port ${PORT}"]
