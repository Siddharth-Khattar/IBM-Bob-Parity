# Parity — Agent rules

## Layout

```
frontend/   React + Vite SPA (Bun + Biome). Pages, providers, router, shadcn primitives.
backend/    FastAPI service (uv + ruff + pyright). Strict separation: api -> services -> models.
shared/     OpenAPI schema, generated TypeScript client, and the shared Bun workspace package.
infra/      Terraform for GCP (Cloud Run, Cloud SQL, AR, Secret Manager, WIF).
scripts/    Cross-service shell helpers (`gen-api.sh`, `init-project.sh`).
.githooks/  Native pre-commit hook -> `make precommit`.
.github/    CI + deploy workflows.
```

## Make vocabulary

- `make install` — hooks + backend deps + root Bun workspace deps. Run once after cloning.
- `make env` — copies `.env.example` to `.env`.
- `make up` / `make up-build` — bring the stack up. `up-build` regenerates the API client first.
- `make db-up` — start only local Postgres. `make migrate` and `make migration` call this automatically.
- `make gen-api` — dumps OpenAPI from checked-out backend code and regenerates `shared/api/generated/`.
- `make precommit` — commit gate: `gen-api-check` (regenerate `shared/api` and fail if committed output is stale), `fmt-check`, `lint`, `typecheck`, `test`. Non-fixing. The git hook calls this verbatim.
- `make ci` — same checks as `precommit` (no image bake).
- `make lint-fix` — fixing pass: `ruff check --fix` + `biome check --write`.
- `make nuke` — destructive (prompts).

## Secrets discipline

- Never commit `.env` or `infra/terraform/terraform.tfvars`. Both are gitignored. The example files (`.env.example`, `terraform.tfvars.example`) are the only secret-shaped files in the repo.
- Cloud Run injects `APP_DATABASE_URL` from Secret Manager at runtime. GitHub Actions does not store the DB secret, while Terraform state remains secret-bearing because it creates the Secret Manager version.
- Pass `TF_VAR_db_password` (and any other sensitive vars) via the environment, not through a checked-in tfvars file.

## "How do I add a model + endpoint + page" recipe

Use this checklist whenever you add a vertical slice (model, API, UI):

1. **Backend.**
   - Model under `backend/app/db/models/<feature>.py`. Re-export it from `app/db/models/__init__.py` so Alembic autogenerate sees it.
   - DTOs under `backend/app/schemas/<feature>.py`.
   - Service under `backend/app/services/<feature>.py` (one async function per use case; takes `AsyncSession`).
   - Router under `backend/app/api/v1/<feature>.py`. Mount via `backend/app/api/v1/router.py`. Routers must be thin and delegate to the service.
2. **Database migration.** `make migration MSG="add <feature>"` starts local Postgres if needed and creates an Alembic migration. Review the generated file, then run `make migrate`.
3. **Schema sync.** `make gen-api` regenerates `shared/api/generated/`. CI runs the same script before building images.
4. **Frontend.**
   - Adapter under `frontend/src/api/<feature>.ts` re-exports SDK calls under stable names (so the SDK can churn without rippling into pages).
   - Page under `frontend/src/pages/<feature>-page.tsx` using TanStack Query plus your form stack (for example React Hook Form and Zod) when the feature needs input validation.
   - Register the route in `frontend/src/app/router.tsx` and add a smoke assertion in `router.test.tsx`.

## Pre-commit expectations

- The hook runs `make precommit` only — it does **not** auto-fix. If a commit is rejected, run `make lint-fix` (or `bun run lint:fix` / `uv run ruff check --fix app tests`), re-stage, and retry.
- `gen-api-check` runs before lint/typecheck: backend OpenAPI changes must be reflected in committed `shared/api/` (run `make gen-api` and commit the diff).
- `pyright` and `tsc` are non-fixing by definition: typing problems require human attention.
- See [TROUBLESHOOTING.md](TROUBLESHOOTING.md) for hook failures, stale generated API, and Compose/DB issues.

## Generated code

- `shared/api/openapi.json` and `shared/api/generated/**` are committed so fresh checkouts, IDEs, and frontend-only commands work before any local generation step. `make gen-api-check` rebuilds them and fails if committed output is stale. `gen-api.sh` adds `// @ts-nocheck` only to generated vendor runtime helpers under `client/` and `core/`; the SDK, schema, and public type surfaces stay under the strict TypeScript gate.
- `GEN_API_SOURCE=local` is the default and generates from checked-out backend code. Use `GEN_API_SOURCE=remote BACKEND_URL=...` only when deliberately checking a deployed schema, or `GEN_API_SOURCE=auto` for legacy fetch-then-local behavior.
- Always treat the SDK as throw-away: never edit files under `shared/api/generated/`. Use the thin adapters in `frontend/src/api/` to add stable names or extra behavior.

## Database

- Alembic is the canonical schema path. Runtime startup never creates or mutates tables.
- Host-side Alembic commands use `ALEMBIC_DATABASE_URL`, defaulting to `127.0.0.1:${POSTGRES_PORT}` from local Postgres settings. Container runtime keeps `APP_DATABASE_URL` pointed at Compose DNS name `db`.
- Local compose applies migrations before starting the backend. Cloud deploy runs the Cloud Run migration job before rolling the backend service.
- New models must be re-exported from `backend/app/db/models/__init__.py` so Alembic autogenerate can compare metadata against the database.
