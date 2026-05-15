# Troubleshooting

Common issues when setting up or contributing to this template. For stack overview and commands, see the root [README.md](../README.md).

## Pre-commit hook rejected my commit

The hook runs `make precommit`, which executes in order:

1. **`gen-api-check`** — regenerates `shared/api/` and fails if it differs from what is committed
2. **`fmt-check`** — `ruff format --check` (backend) and Biome format check (frontend)
3. **`lint`** — `ruff check` and Biome check (non-fixing)
4. **`typecheck`** — pyright and `tsc -b`
5. **`test`** — pytest and Vitest

**What to do:**

```sh
# See which step failed (re-run the same gate locally)
make precommit

# Auto-fix formatting and safe lint issues, then re-stage
make lint-fix
make fmt          # if fmt-check failed and lint-fix did not format everything

# If gen-api-check failed, regenerate and commit shared/api
make gen-api
git add shared/api
```

Typing errors (`pyright`, `tsc`) must be fixed in source; the hook does not auto-fix them.

## Stale or missing generated API (`gen-api-check` / `make gen-api`)

**Symptoms:** `git diff --exit-code -- shared/api` fails after `make gen-api`, or commits fail only after you changed backend routes/schemas.

**Cause:** `shared/api/openapi.json` and `shared/api/generated/**` are committed artifacts. They must match the checked-out backend.

**Fix:**

```sh
make install              # root bun install + backend uv sync
make gen-api              # dump OpenAPI + regenerate TS client
git add shared/api
make precommit
```

**Prerequisites for `make gen-api`:**

- `make` and `bun` on PATH
- Root `node_modules` from `bun install` at repo root (not only `cd frontend`)
- Backend env from `uv sync` in `backend/` (local dump uses `make -C backend openapi`)

**Alternate schema sources** (see `scripts/gen-api.sh`):

| `GEN_API_SOURCE` | Behavior |
| ---------------- | -------- |
| `local` (default) | Dump from checked-out backend code |
| `remote` | Fetch `BACKEND_URL/api/openapi.json` (running backend must expose OpenAPI) |
| `auto` | Try remote fetch, fall back to local dump |

```sh
GEN_API_SOURCE=remote BACKEND_URL=http://localhost:8000 make gen-api
```

Do not hand-edit files under `shared/api/generated/`. Extend behavior in `frontend/src/api/` adapters instead.

## Compose / stack will not start

**Postgres not ready / connection refused**

- Ensure `.env` exists (`make env`) and ports are free (`POSTGRES_PORT`, `BACKEND_PORT`, `FRONTEND_PORT` in `.env.example`).
- Start DB only: `make db-up`, then `make migrate`.
- Full stack: `make up-build` (rebuilds images and runs `gen-api` first).

**Port confusion (5173 vs 8080)**

- Default dev uses `docker-compose.override.yml` (auto-loaded): frontend Vite on **5173**, backend on **8000**.
- Prod-like local topology (static nginx on **8080**): `COMPOSE_FILE=docker-compose.yml make up-build`

**Stale Postgres data / migration errors**

```sh
make down
make nuke                 # prompts; drops the Postgres volume
make env                  # only if .env is missing
make up-build
```

Review new migrations under `backend/app/db/migrations/` before applying.

## Wrong database URL (host vs container)

| Context | URL host | Variable |
| ------- | -------- | -------- |
| Backend in Compose | `db` | `APP_DATABASE_URL` in `.env` |
| Host `make run` / `make -C backend migrate` | `127.0.0.1` | `ALEMBIC_DATABASE_URL` or derived from `POSTGRES_*` |

If host commands cannot reach Postgres, run `make db-up` and confirm `POSTGRES_PORT` matches the exposed port.

## `bun install --frozen-lockfile` fails after renaming the project

After `scripts/init-project.sh --apply`, refresh the lockfile intentionally:

```sh
bun install
cd backend && uv lock && cd ..
make precommit
```

## CI passes locally for `precommit` but fails in GitHub Actions

Run the CI gate locally:

```sh
make ci
make -C frontend build
make bake                # requires Docker Buildx
```

Confirm tool versions match [README.md — Tool versions](../README.md#tool-versions).
