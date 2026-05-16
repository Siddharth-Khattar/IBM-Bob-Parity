# Backend

FastAPI service (Python 3.13, uv, SQLAlchemy 2 async, Alembic, structlog). Stack overview and quickstart: repo root [README.md](../README.md).

## Role in the monorepo

| Layer | Path | Rule |
| ----- | ---- | ---- |
| HTTP routers | `app/api/v1/` | Thin; delegate to services |
| Business logic | `app/services/` | One async function per use case; takes `AsyncSession` |
| DTOs | `app/schemas/` | Pydantic models |
| ORM models | `app/db/models/` | Re-export from `app/db/models/__init__.py` for Alembic |
| Migrations | `app/db/migrations/` | Canonical schema path; runtime does not create tables |
| Config | `app/config.py` | `APP_*` settings; loads `.env` from CWD |

API is mounted at `/api` (versioned routers live under `/api/v1/...` once you mount them). OpenAPI is served at `/api/openapi.json` when `APP_DOCS_ENABLED=true`.

The Python package name stays `app` even after `init-project.sh` renames project identity elsewhere.

## Install and run

```sh
# From repo root (recommended)
make install
make env
make db-up
make migrate
make up-build              # backend in Compose with hot reload

# Backend only on the host
make -C backend install      # uv sync
make db-up                   # Compose Postgres on localhost
make -C backend migrate
make -C backend run          # :8000, --reload
```

## Database URLs

| Context | Host in URL | Variable |
| ------- | ----------- | -------- |
| Container (Compose) | `db` | `APP_DATABASE_URL` in root `.env` |
| Host Alembic / `make run` | `127.0.0.1` | `ALEMBIC_DATABASE_URL` or derived from `POSTGRES_*` |

Root `make migrate` and `make migration` start Compose Postgres first, then invoke this Makefile.

## Daily commands

```sh
make -C backend help
make -C backend test
make -C backend lint
make -C backend typecheck
make -C backend openapi       # dump OpenAPI JSON to stdout
make -C backend migration MSG="add feature"
make -C backend migrate
```

After API surface changes, from repo root: `make gen-api` (updates `shared/api/` for the frontend).

## Adding a feature

Follow the items demo and root [README.md — Adding a new feature](../README.md#adding-a-new-feature-the-items-demo-is-the-recipe).

## Commit gate

Root `make precommit` includes backend `fmt-check`, `lint`, `typecheck`, `test`, and `gen-api-check`. See [docs/TROUBLESHOOTING.md](../docs/TROUBLESHOOTING.md).
