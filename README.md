# Parity

Production-grade infrastructure with prototype-grade features. Copy, initialize, build.

```mermaid
flowchart LR
    frontend["frontend<br/>Vite + bun<br/>nginx (SPA)<br/>:5173 (dev)"]
    backend["backend<br/>FastAPI<br/>uvicorn<br/>:8000"]
    db["db<br/>Postgres 18<br/>(compose)<br/>:5432"]

    frontend -->|/api/...| backend
    backend -->|asyncpg| db
```


| Path                 | Stack                                                                    |
| -------------------- | ------------------------------------------------------------------------ |
| `frontend/`          | React 19 + Vite 8 + bun + Biome + Tailwind v4 + shadcn + react-router v7 |
| `backend/`           | FastAPI + Pydantic v2 + SQLAlchemy 2 (async) + asyncpg + structlog       |
| `shared/api/`        | OpenAPI schema + auto-generated TypeScript SDK (`make gen-api`)          |
| `infra/terraform/`   | GCP: Cloud Run + Cloud SQL + Artifact Registry + Secret Manager + WIF    |
| `scripts/`           | Repo-wide shell helpers (`gen-api.sh`, `init-project.sh`)                |
| `.githooks/`         | Native git pre-commit hook running `make precommit`                      |
| `.github/workflows/` | `ci.yml` (lint/typecheck/test/build) + `deploy.yml` (WIF -> Cloud Run)   |


## Tool versions

Align local tooling with CI (`.github/workflows/ci.yml`) so `make precommit` and `make ci` behave the same on your machine and in GitHub Actions.

| Tool | Version / constraint | Where it is defined |
| ---- | -------------------- | ------------------- |
| Python | `>=3.13,<3.14` | `backend/pyproject.toml` |
| uv | `0.11.8` (CI pin) | `.github/workflows/ci.yml` |
| Bun | `>=1.3.13 <2` (CI uses `1.3.13`) | Root `package.json` `engines`, CI |
| Docker | Recent Engine with **Buildx** (for `make bake`) | Host install |
| Make | Any recent GNU/BSD make | Host install |

Install `uv` and `bun` at or above these versions before `make install`. See [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) when hooks or codegen fail.

## Quickstart

Prerequisites: Docker, `bun`, `uv`, `make` (see [Tool versions](#tool-versions)).

```sh
make install            # hooks + backend + root Bun workspace deps
make env                # creates .env from .env.example
make gen-api            # dumps OpenAPI + regenerates the TS client
make up-build           # builds images and brings up the full stack
open http://localhost:5173
```

The landing page links into the design system route inside the app shell. The backend currently exposes health and readiness probes plus OpenAPI generation plumbing; product routers and Postgres-backed features are added through the workflow below. Schema changes are managed through Alembic migrations under `backend/app/db/migrations/`.

## Daily targets

```sh
make precommit          # gen-api-check + fmt-check + lint + typecheck + test (same as the hook)
make migrate            # start local Postgres if needed, then apply backend database migrations
make lint-fix           # ruff --fix + biome --write across both services
make test               # pytest + vitest
make logs               # tail combined compose logs
make down               # stop the stack (keeps the Postgres volume)
make nuke               # stop + drop the Postgres volume (prompts y/N)
```

`make help` from the root or either service prints the full target catalog.

## Adding a new feature

1. Add a SQLAlchemy model under `backend/app/db/models/` and re-export it from `__init__.py`.
2. Add Pydantic DTOs under `backend/app/schemas/`.
3. Add a service module under `backend/app/services/` (no SQL in routers).
4. Add the router under `backend/app/api/v1/` and include it from `backend/app/api/v1/router.py`.
5. `make migration MSG="add <feature>"` to start local Postgres if needed and generate the migration, then review it.
6. `make migrate` to apply migrations locally.
7. `make gen-api` to regenerate `shared/api/generated/` so the frontend gets typed bindings.
8. Add a thin adapter under `frontend/src/api/<feature>.ts` that wraps the generated SDK behind stable names.
9. Build the page under `frontend/src/pages/` and register the route in `frontend/src/app/router.tsx`.

## Start a new project from this template

```sh
# 1. Copy the template into the new project folder.
cp -R Parity your-app
cd your-app

# 2. Start from a clean first-commit history and remove local-only state if it came along.
rm -rf .git
rm -rf .env backend/.venv node_modules frontend/node_modules shared/node_modules frontend/dist infra/terraform/.terraform

# 3. Preview the known-safe project identity edits.
scripts/init-project.sh your-app "Your App"

# 4. Apply them when the preview looks right.
scripts/init-project.sh --apply your-app "Your App"

# 5. Manual checks:
#    - The backend Python package intentionally stays named `app`.
#    - Backend runtime env vars intentionally keep the APP_ prefix.
#    - GitHub repo variable APP_NAME should be set to the new slug.
#    - AR_REPO should point at the Artifact Registry repository for the new slug.
#    - Cloud Run service names are <new>-backend and <new>-frontend.

# 6. Refresh lockfiles after package-name edits, install the hook, then run the gate.
cd backend && uv lock && cd ..
bun install
git init
make install-hooks
make precommit

# 7. Commit the initialized project.
git add .
git commit -m "Initial scaffold"
```

`scripts/init-project.sh` works before `git init`. It edits only known project identity surfaces, regenerates `.env` from `.env.example` when run with `--apply`, and prints an audit scan for remaining template identifiers. Keep the display title plain ASCII because it is inserted into code and config string literals. The script does not touch `PRD.md`, lockfiles, generated API artifacts, the backend Python `app` package, or `APP_*` runtime env vars.

`bun` is strict: `bun install --frozen-lockfile` can fail after renaming until you refresh the lockfile intentionally.

## Cloud setup

See `infra/terraform/README.md` for the GCP first-run playbook (creating the project, applying terraform, wiring GitHub repo variables for the deploy workflow).

## Secrets

- Local: `.env` is the only secret-bearing file. It is gitignored. Copy from `.env.example` via `make env`.
- Cloud: Cloud Run injects `APP_DATABASE_URL` and `APP_LLM_API_KEY` from Secret Manager at runtime; GitHub Actions does not store secret values.
- LLM key: Terraform creates the `APP_LLM_API_KEY` secret container only. Add the secret version out-of-band with `gcloud secrets versions add APP_LLM_API_KEY --data-file=/path/to/key-file` before deploying extraction.
- Browser CORS: deploy updates `APP_CORS_ORIGINS` to the exact frontend origin after the frontend URL exists. Set `FRONTEND_ORIGIN` in GitHub repo variables when using a custom domain.
- Terraform: pass `db_password` through `TF_VAR_db_password` (or a gitignored `terraform.tfvars`) — never commit `*.tfvars`.

## Tests + gates


| Gate           | Command                                                              |
| -------------- | -------------------------------------------------------------------- |
| Backend lint   | `make -C backend lint`                                               |
| Backend type   | `make -C backend typecheck`                                          |
| Backend tests  | `make -C backend test`                                               |
| Frontend lint  | `make -C frontend lint`                                              |
| Frontend type  | `make -C frontend typecheck`                                         |
| Frontend test  | `make -C frontend test`                                              |
| Frontend build | `make -C frontend build`                                             |
| Local gate     | `make precommit` (regenerates API artifacts, then fails if stale; runs tests) |
| CI-equivalent  | `make ci` (same checks as precommit) + `make -C frontend build` + `make bake` |


GitHub Actions runs `make ci`, builds the frontend, and bakes images. `make precommit` is the local commit gate (`.githooks/pre-commit`); it is narrower than full CI (no image bake). See [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) when a commit is rejected.

## Service READMEs

| Path | Focus |
| ---- | ----- |
| `backend/README.md` | FastAPI layout, host vs Compose DB URLs, backend-only dev |
| `frontend/README.md` | Vite app, adapters, env vars, frontend-only dev |
| `shared/README.md` | OpenAPI contract, generated client, `make gen-api` |
