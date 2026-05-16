# Technology Stack

**Analysis Date:** 2026-05-16

## Scaffold Boundary

This repository is a brownfield template/scaffold for Parity-Explore, not a validated product implementation. Treat `frontend/`, `backend/`, `shared/api/`, and `infra/terraform/` as production-oriented foundations with prototype-grade feature surface.

Current implemented runtime capability is limited to:
- A React/Vite landing page and design-system shell in `frontend/src/pages/landing-page.tsx`, `frontend/src/pages/design-system-page.tsx`, and `frontend/src/app/router.tsx`
- FastAPI liveness and readiness endpoints in `backend/app/main.py`
- A generated OpenAPI/TypeScript client for health probes in `shared/api/openapi.json` and `shared/api/generated/`
- Local and cloud infrastructure scaffolding in `docker-compose.yml`, `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`, and `infra/terraform/`

Do not infer real product features, user workflows, authentication, authorization, or domain API behavior from scaffold text in `README.md`, `backend/README.md`, or `frontend/README.md`. Some docs and sample adapters still refer to an items demo, while the current backend router in `backend/app/api/v1/router.py` mounts no product routers and `shared/api/openapi.json` contains only `/healthz` and `/readyz`.

## Languages

**Primary:**
- TypeScript 6.0.3 lockfile version - Frontend SPA, route tree, UI primitives, generated API client, and scripts in `frontend/src/`, `shared/api/generated/`, `frontend/openapi-ts.config.ts`, and `frontend/package.json`
- Python 3.13 - FastAPI backend and Alembic migration stack in `backend/app/`, with version constraints in `backend/pyproject.toml` and `backend/.python-version`

**Secondary:**
- HCL / Terraform >= 1.10.0 - GCP infrastructure scaffold in `infra/terraform/versions.tf`, `infra/terraform/main.tf`, `infra/terraform/variables.tf`, and `infra/terraform/outputs.tf`
- Shell - Repo automation in `Makefile`, `backend/Makefile`, `frontend/Makefile`, `scripts/gen-api.sh`, `scripts/init-project.sh`, and `scripts/with-env.sh`
- CSS - Tailwind v4 theme and design tokens in `frontend/src/styles/globals.css`, with design reference in `docs/DESIGN_SYSTEM.md`
- Dockerfile syntax - Container images in `backend/Dockerfile` and `frontend/Dockerfile`
- YAML - CI/CD and dependency update workflows in `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`, and `.github/dependabot.yml`

## Runtime

**Environment:**
- Browser SPA served by Vite in development and unprivileged nginx in production, configured in `frontend/vite.config.ts`, `frontend/nginx.conf`, and `frontend/Dockerfile`
- FastAPI served by Uvicorn with application factory `app.main:create_app`, configured in `backend/app/main.py`, `backend/Makefile`, and `backend/Dockerfile`
- PostgreSQL 18 for local Compose and Cloud SQL, declared in `docker-compose.yml` and `infra/terraform/variables.tf`
- Cloud Run target for backend, frontend, and migration job, declared in `infra/terraform/main.tf` and deployed by `.github/workflows/deploy.yml`

**Package Manager:**
- Bun `>=1.3.13 <2`, with CI pin `1.3.13`; root workspace is defined in `package.json`, lockfile is `bun.lock`, and workspace members are `frontend/` and `shared/`
- uv `0.11.8` in CI and backend Docker build; backend lockfile is `backend/uv.lock`, project metadata is `backend/pyproject.toml`
- Lockfiles: `bun.lock` present, `backend/uv.lock` present

## Frameworks

**Core:**
- React 19.2.5 - Frontend rendering in `frontend/src/main.tsx` and route components under `frontend/src/`
- Vite 8.0.10 - Frontend dev server, production build, and `/api` proxy in `frontend/vite.config.ts`
- React Router 7.14.2 - Browser routing in `frontend/src/app/router.tsx`
- Tailwind CSS 4.2.4 - Utility CSS and token bridge in `frontend/src/styles/globals.css`, wired by `@tailwindcss/vite` in `frontend/vite.config.ts`
- Radix UI 1.4.3 and shadcn CLI 4.6.0 - UI primitives and generation conventions in `frontend/src/components/ui/` and `frontend/package.json`
- FastAPI 0.136.1 - Backend app factory, docs, health, CORS, and routing in `backend/app/main.py`
- SQLAlchemy 2.0.49 async - Database engine/session layer in `backend/app/db/session.py`
- Alembic 1.18.4 - Database migration CLI and environment in `backend/alembic.ini` and `backend/app/db/migrations/env.py`
- Pydantic 2.13.4 and pydantic-settings 2.14.1 - Backend schemas and typed settings in `backend/app/schemas/health.py` and `backend/app/config.py`

**Testing:**
- Vitest 4.1.5 with jsdom 29.1.1 - Frontend tests configured in `frontend/vite.config.ts` and run by `frontend/package.json`
- Testing Library React 16.3.2 and jest-dom 6.9.1 - Frontend component/router tests in `frontend/src/app/router.test.tsx` and setup in `frontend/src/test/setup.ts`
- pytest 9.0.3 with pytest-asyncio 1.3.0 - Backend tests configured in `backend/pyproject.toml`
- httpx 0.28.1 and aiosqlite 0.22.1 - Backend test support in `backend/pyproject.toml` and `backend/uv.lock`

**Build/Dev:**
- Biome 2.4.13 - Frontend formatting/linting in `frontend/biome.json`
- Ruff 0.15.13 - Backend formatting/linting in `backend/pyproject.toml`
- Pyright 1.1.409 - Backend type checking in `backend/pyrightconfig.json`
- TypeScript project references - Frontend type checking in `frontend/tsconfig.json`, `frontend/tsconfig.app.json`, and `frontend/tsconfig.node.json`
- @hey-api/openapi-ts 0.97.0 with @hey-api/client-fetch 0.13.1 - API client generation in `frontend/openapi-ts.config.ts`, `scripts/gen-api.sh`, and `shared/api/generated/`
- Docker Buildx bake - Image builds in `docker-bake.hcl`, `Makefile`, and `.github/workflows/ci.yml`
- Terraform Google provider `~> 6.0` and random provider `~> 3.6` - Infrastructure provider pins in `infra/terraform/versions.tf`

## Key Dependencies

**Critical:**
- `@parity/shared` workspace - Frontend consumes generated API artifacts from `shared/api/generated/` through `@shared/*` path alias in `frontend/tsconfig.paths.json`
- `@tanstack/react-query` 5.100.6 - Shared server-state client in `frontend/src/lib/query-client.ts`
- `zod` 4.4.1 - Frontend environment validation in `frontend/src/config/env.ts`
- `react-hook-form` 7.74.0 and `@hookform/resolvers` 5.2.2 - Form stack available in `frontend/package.json`
- `class-variance-authority`, `clsx`, and `tailwind-merge` - UI component variant and class composition in `frontend/src/components/ui/button.tsx` and `frontend/src/lib/utils.ts`
- `lucide-react` 1.16.0 - Icon set used by pages and shell components under `frontend/src/`
- `motion` 12.38.0 - Animation runtime used by UI/layout components under `frontend/src/components/`
- `next-themes` 0.4.6 - Theme provider in `frontend/src/app/providers.tsx`
- `@lottiefiles/dotlottie-react` 0.19.2 - 404 mascot renderer in `frontend/src/components/not-found/not-found-mascot-lottie.tsx`
- `asyncpg` 0.31.0 - PostgreSQL async driver for SQLAlchemy in `backend/pyproject.toml`
- `structlog` 25.5.0 - Structured backend logging in `backend/app/logging.py`
- `uvicorn[standard]` 0.47.0 - ASGI server in `backend/Dockerfile` and `backend/Makefile`

**Infrastructure:**
- `postgres:18-alpine` - Local database image in `docker-compose.yml`
- `oven/bun:1.3.13-alpine` - Frontend build image in `frontend/Dockerfile`
- `nginxinc/nginx-unprivileged:1.29-alpine` - Frontend runtime image in `frontend/Dockerfile`
- `python:3.13-slim-trixie` - Backend build/runtime image in `backend/Dockerfile`
- `ghcr.io/astral-sh/uv:0.11.8` - Backend dependency installer image in `backend/Dockerfile`
- GitHub Actions pinned actions - CI/deploy uses pinned SHAs in `.github/workflows/ci.yml` and `.github/workflows/deploy.yml`
- Google Cloud SDK CLI - Deploy workflow invokes `gcloud run`, `gcloud auth configure-docker`, and Cloud Run job execution in `.github/workflows/deploy.yml`

## Configuration

**Environment:**
- Root `.env` is present and secret-bearing; do not read or commit it. It is created from `.env.example` by `make env` in `Makefile`
- `.env.example` is present as an example env file; treat values as configuration shape only
- Backend runtime settings use `APP_*` variables through `backend/app/config.py`, including `APP_DATABASE_URL`, `APP_ENVIRONMENT`, `APP_LOG_LEVEL`, `APP_LOG_FORMAT`, `APP_CORS_ORIGINS`, `APP_DOCS_ENABLED`, `APP_DB_POOL_SIZE`, `APP_DB_MAX_OVERFLOW`, and `APP_DB_POOL_RECYCLE_SECONDS`
- Cloud Run `PORT` is accepted without the `APP_` prefix by `backend/app/config.py` and `frontend/nginx.conf`
- Frontend public env uses `VITE_API_BASE_URL` and `VITE_LOG_LEVEL` validated in `frontend/src/config/env.ts`
- Vite dev proxy uses `VITE_API_PROXY_TARGET` in `frontend/vite.config.ts`
- API generation uses `GEN_API_SOURCE`, `BACKEND_URL`, and `OPENAPI_INPUT` in `scripts/gen-api.sh` and `frontend/openapi-ts.config.ts`
- Terraform variables use `TF_VAR_project_id`, `TF_VAR_region`, `TF_VAR_app_name`, `TF_VAR_github_repo`, `TF_VAR_db_password`, `TF_VAR_db_tier`, `TF_VAR_postgres_version`, and `TF_VAR_cors_origins` mapped from `infra/terraform/variables.tf`

**Build:**
- Root orchestration lives in `Makefile`; service-specific targets live in `backend/Makefile` and `frontend/Makefile`
- Frontend config files: `frontend/vite.config.ts`, `frontend/biome.json`, `frontend/tsconfig.json`, `frontend/tsconfig.app.json`, `frontend/tsconfig.node.json`, `frontend/tsconfig.paths.json`, `frontend/openapi-ts.config.ts`, and `frontend/nginx.conf`
- Backend config files: `backend/pyproject.toml`, `backend/pyrightconfig.json`, `backend/alembic.ini`, `backend/.python-version`, and `backend/uv.lock`
- Container/orchestration files: `docker-compose.yml`, `backend/Dockerfile`, `frontend/Dockerfile`, and `docker-bake.hcl`
- Infrastructure files: `infra/terraform/main.tf`, `infra/terraform/variables.tf`, `infra/terraform/outputs.tf`, `infra/terraform/versions.tf`, and `infra/terraform/.terraform.lock.hcl`
- CI/CD files: `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`, and `.github/dependabot.yml`

## Platform Requirements

**Development:**
- Install Bun compatible with root `package.json`; CI uses `BUN_VERSION=1.3.13` in `.github/workflows/ci.yml`
- Install uv compatible with backend lockfile; CI uses `UV_VERSION=0.11.8` in `.github/workflows/ci.yml`
- Install Python 3.13 matching `backend/.python-version` and `backend/pyproject.toml`
- Install Docker with Compose and Buildx for `make up`, `make up-build`, `make bake`, and Compose-backed Postgres in `docker-compose.yml`
- Install make for root/service commands in `Makefile`, `backend/Makefile`, and `frontend/Makefile`
- Run `make install`, `make env`, `make gen-api`, and `make up-build` from repo root for the full scaffold path

**Production:**
- Target platform is Google Cloud Run for `backend` and `frontend`, Cloud Run Jobs for migrations, Cloud SQL Postgres for database, Artifact Registry for images, Secret Manager for database URL, and Workload Identity Federation for GitHub Actions deploys
- Terraform requires a GCS backend configured at init time in `infra/terraform/versions.tf`
- Deploy workflow requires GitHub repo variables documented in `.github/workflows/deploy.yml`: `GCP_PROJECT_ID`, `GCP_REGION`, `APP_NAME`, `WIF_PROVIDER`, `WIF_SERVICE_ACCOUNT`, `AR_REPO`, and `DB_INSTANCE_CONNECTION_NAME`
- Production API docs are disabled through `APP_DOCS_ENABLED=false` in `infra/terraform/main.tf` and `.github/workflows/deploy.yml`

## Project Skills and Local Rules

- Project-local GSD skills are installed under `.codex/skills/`; their common adapter requires preserving GSD workflow gates, avoiding silent defaults for interactive questions, and using repo planning artifacts as workflow outputs
- `docs/REPO.md` reinforces the stack boundaries: frontend in `frontend/`, backend in `backend/`, generated API contract in `shared/`, infrastructure in `infra/`, scripts in `scripts/`, and workflows in `.github/`
- `docs/DESIGN_SYSTEM.md` is the canonical UI system reference for future frontend feature work and maps directly to tokens in `frontend/src/styles/globals.css`

---

*Stack analysis: 2026-05-16*
