# External Integrations

**Analysis Date:** 2026-05-16

## Scaffold Boundary

This repository has integration scaffolding, not product integrations. The current backend API contract in `shared/api/openapi.json` exposes only `/healthz` and `/readyz`; `backend/app/api/v1/router.py` defines an empty `/api/v1` router. There are no implemented user accounts, external product APIs, AI providers, payments, email providers, analytics SDKs, webhooks, or domain-specific data flows.

Treat references to an items demo in `README.md`, `backend/README.md`, `frontend/README.md`, `docs/REPO.md`, `frontend/src/api/items.ts`, and `.github/workflows/deploy.yml` as scaffold/sample remnants until code and generated API artifacts align. The active generated SDK in `shared/api/generated/sdk.gen.ts` contains only `livenessProbe` and `readinessProbe`.

## APIs & External Services

**Browser to Backend API:**
- FastAPI backend - Browser API origin for future app calls
  - SDK/Client: Generated fetch client from `@hey-api/client-fetch` in `shared/api/generated/`
  - Frontend config: `frontend/src/main.tsx` sets `apiClient` base URL from `frontend/src/config/env.ts`
  - Dev proxy: `frontend/vite.config.ts` proxies `/api` to `VITE_API_PROXY_TARGET` or `http://localhost:8000`
  - Auth: None implemented
  - Current routes: `/healthz` and `/readyz` only in `backend/app/main.py` and `shared/api/openapi.json`

**OpenAPI Generation:**
- FastAPI OpenAPI schema - Committed API contract for frontend generation
  - Generator: `@hey-api/openapi-ts` configured in `frontend/openapi-ts.config.ts`
  - Script: `scripts/gen-api.sh`
  - Source: Local backend dump by default through `make -C backend openapi`; optional remote fetch from `BACKEND_URL`
  - Output: `shared/api/openapi.json` and `shared/api/generated/`
  - Auth: None

**Google Cloud Platform:**
- Cloud Run - Hosts backend service, frontend service, and migration job
  - Terraform: `infra/terraform/main.tf`
  - Deploy: `.github/workflows/deploy.yml`
  - Auth: GitHub Actions Workload Identity Federation, not app-user auth
- Cloud SQL for PostgreSQL - Managed database target for backend
  - Terraform: `infra/terraform/main.tf`
  - Client: SQLAlchemy async with `asyncpg` in `backend/app/db/session.py`
  - Auth/secret: `APP_DATABASE_URL` from Secret Manager
- Artifact Registry - Stores backend and frontend Docker images
  - Terraform: `infra/terraform/main.tf`
  - Build: `docker-bake.hcl`
  - Push: `.github/workflows/deploy.yml`
- Secret Manager - Stores backend database URL
  - Terraform secret: `google_secret_manager_secret.db_url` in `infra/terraform/main.tf`
  - Runtime injection: `APP_DATABASE_URL` in `infra/terraform/main.tf` and `.github/workflows/deploy.yml`
- Workload Identity Federation - Lets GitHub Actions deploy without JSON service-account keys
  - Terraform: `google_iam_workload_identity_pool` and provider in `infra/terraform/main.tf`
  - GitHub action: `google-github-actions/auth` in `.github/workflows/deploy.yml`

**GitHub Platform:**
- GitHub Actions - CI and deployment automation
  - CI: `.github/workflows/ci.yml`
  - Deploy: `.github/workflows/deploy.yml`
  - Auth: OIDC to GCP through WIF variables `WIF_PROVIDER` and `WIF_SERVICE_ACCOUNT`
- Dependabot - Dependency update automation
  - Config: `.github/dependabot.yml`
  - Ecosystems: GitHub Actions, npm workspace, uv backend

**Third-Party Product APIs:**
- Not detected in implemented source
  - No Stripe, Supabase, AWS SDK, OpenAI/Anthropic SDK, email/SMS provider, analytics SDK, or search provider imports were detected under `backend/`, `frontend/`, `shared/`, `scripts/`, or `infra/`

## Data Storage

**Databases:**
- Local PostgreSQL 18 via Docker Compose
  - Service: `db` in `docker-compose.yml`
  - Connection: `APP_DATABASE_URL` for backend containers, host migration URL derived from `ALEMBIC_DATABASE_URL` or `POSTGRES_*` in `backend/Makefile`
  - Client: SQLAlchemy async engine/session in `backend/app/db/session.py`
  - Schema management: Alembic in `backend/alembic.ini` and `backend/app/db/migrations/`
  - Current schema: No concrete ORM model files or revision files are present under `backend/app/db/models/` and `backend/app/db/migrations/versions/`
- Cloud SQL PostgreSQL
  - Terraform: `google_sql_database_instance.postgres`, `google_sql_database.app_db`, and `google_sql_user.app_user` in `infra/terraform/main.tf`
  - Connection: `APP_DATABASE_URL` stored in Secret Manager and injected into Cloud Run
  - Client: SQLAlchemy async with `asyncpg` in `backend/app/db/session.py`

**File Storage:**
- Local/static assets only
  - Frontend public assets live under `frontend/public/`, including fonts, brand images, `frontend/public/site.webmanifest`, and `frontend/public/lottie/not-found-mascot.json`
  - No S3, Google Cloud Storage application bucket, or upload pipeline is implemented in app code
  - Terraform uses a GCS backend for Terraform state in `infra/terraform/versions.tf`, but this is infrastructure state, not product file storage

**Caching:**
- No application cache service detected
  - No Redis, Memcached, or CDN integration is implemented
  - Frontend query caching is in-memory TanStack Query configuration in `frontend/src/lib/query-client.ts`
  - Docker/CI build caches use BuildKit GHA/registry cache in `docker-bake.hcl`, `.github/workflows/ci.yml`, and `.github/workflows/deploy.yml`

## Authentication & Identity

**Auth Provider:**
- Application user auth: Not implemented
  - No auth routes, JWT/session middleware, OAuth provider, user model, or authorization policy files were detected
  - `backend/app/main.py` configures CORS but does not configure authentication middleware
  - `frontend/src/app/router.tsx` has public routes for `/`, `/design-system`, and a not-found route

**Infrastructure Identity:**
- GitHub Actions to GCP uses Workload Identity Federation
  - Terraform: `infra/terraform/main.tf`
  - Deploy workflow: `.github/workflows/deploy.yml`
  - Required repo variables: `WIF_PROVIDER`, `WIF_SERVICE_ACCOUNT`, `GCP_PROJECT_ID`, `GCP_REGION`, `APP_NAME`, `AR_REPO`, and `DB_INSTANCE_CONNECTION_NAME`
- Cloud Run runtime uses the default Compute service account
  - Secret access and Cloud SQL client permissions are granted in `infra/terraform/main.tf`

**Public Access:**
- Terraform grants public invocation to both backend and frontend Cloud Run services
  - Files: `infra/terraform/main.tf`
  - Deployment also uses `--allow-unauthenticated` in `.github/workflows/deploy.yml`
  - This is prototype-scope platform access, not app-level auth

## Monitoring & Observability

**Error Tracking:**
- None detected
  - No Sentry, Datadog, Honeycomb, OpenTelemetry exporter, or cloud error-reporting SDK is configured in `frontend/package.json`, `backend/pyproject.toml`, or app source

**Logs:**
- Backend structured logs use `structlog`
  - Implementation: `backend/app/logging.py`
  - Configuration: `APP_LOG_LEVEL` and `APP_LOG_FORMAT` in `backend/app/config.py`
  - Request context: `backend/app/middleware.py`
- Frontend browser logs use an internal console logger
  - Implementation: `frontend/src/lib/logger.ts`
  - Configuration: `VITE_LOG_LEVEL` in `frontend/src/config/env.ts`
  - No external log drain is configured
- Platform logs are implicit Cloud Run and GitHub Actions logs
  - Cloud Run deploy: `.github/workflows/deploy.yml`
  - CI logs: `.github/workflows/ci.yml`

## CI/CD & Deployment

**Hosting:**
- Local Compose stack
  - Services: `db`, `backend`, and `frontend` in `docker-compose.yml`
  - Root lifecycle commands: `Makefile`
- Google Cloud Run
  - Backend service: `google_cloud_run_v2_service.backend` in `infra/terraform/main.tf`
  - Frontend service: `google_cloud_run_v2_service.frontend` in `infra/terraform/main.tf`
  - Migration job: `google_cloud_run_v2_job.migrate` in `infra/terraform/main.tf`

**CI Pipeline:**
- GitHub Actions CI in `.github/workflows/ci.yml`
  - Runs `uv sync --frozen`, Bun setup, root workspace install, `make ci`, API artifact upload, and buildx image builds
  - Builds images through `docker-bake.hcl`
- GitHub Actions deploy in `.github/workflows/deploy.yml`
  - Triggered by successful `ci` workflow on `main` or manual dispatch
  - Authenticates to GCP via WIF
  - Builds and pushes backend/frontend images to Artifact Registry
  - Runs Cloud Run migration job before backend deployment
  - Deploys backend, builds frontend with backend URL baked into `VITE_API_BASE_URL`, deploys frontend, then updates backend CORS
  - Smoke tests `/healthz` and `/readyz`; the current CORS preflight step still targets `/api/v1/items`, which is not present in current `shared/api/openapi.json`

## Environment Configuration

**Required env vars:**
- Backend runtime:
  - `APP_DATABASE_URL` - SQLAlchemy async database URL, configured in `backend/app/config.py`
  - `APP_ENVIRONMENT` - `local`, `staging`, or `production`, configured in `backend/app/config.py`
  - `APP_LOG_LEVEL` - backend log level, configured in `backend/app/config.py`
  - `APP_LOG_FORMAT` - `json` or `console`, configured in `backend/app/config.py`
  - `APP_CORS_ORIGINS` - comma-separated allowed browser origins, configured in `backend/app/config.py`
  - `APP_DOCS_ENABLED` - controls `/api/docs` and `/api/openapi.json`, configured in `backend/app/config.py`
  - `PORT` - Cloud Run/container port accepted by backend and frontend runtime
- Backend database/migration local helpers:
  - `ALEMBIC_DATABASE_URL`, `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_HOST`, and `POSTGRES_PORT` are referenced by `backend/Makefile` and `Makefile`
- Frontend public build/runtime:
  - `VITE_API_BASE_URL` - backend root URL for generated client config in `frontend/src/main.tsx`
  - `VITE_API_PROXY_TARGET` - Vite dev proxy target in `frontend/vite.config.ts`
  - `VITE_LOG_LEVEL` - frontend logger level in `frontend/src/config/env.ts`
  - `FRONTEND_PORT` - local Compose host port referenced by `Makefile`
- API generation:
  - `GEN_API_SOURCE`, `BACKEND_URL`, and `OPENAPI_INPUT` are used by `scripts/gen-api.sh` and `frontend/openapi-ts.config.ts`
- Terraform:
  - `TF_VAR_project_id`, `TF_VAR_region`, `TF_VAR_app_name`, `TF_VAR_github_repo`, `TF_VAR_db_password`, `TF_VAR_db_tier`, `TF_VAR_postgres_version`, and `TF_VAR_cors_origins` correspond to `infra/terraform/variables.tf`
- GitHub deploy variables:
  - `GCP_PROJECT_ID`, `GCP_REGION`, `APP_NAME`, `WIF_PROVIDER`, `WIF_SERVICE_ACCOUNT`, `AR_REPO`, `DB_INSTANCE_CONNECTION_NAME`, and optional `FRONTEND_ORIGIN` are documented in `.github/workflows/deploy.yml`

**Secrets location:**
- Local secrets: `.env` exists and is gitignored; do not read or commit it
- Example env shape: `.env.example` exists; do not treat example values as production secrets
- Cloud database URL: Google Secret Manager secret `APP_DATABASE_URL` declared in `infra/terraform/main.tf`
- Terraform sensitive input: `db_password` is declared sensitive in `infra/terraform/variables.tf` and should be supplied through `TF_VAR_db_password` or a gitignored tfvars file
- GitHub Actions: `.github/workflows/deploy.yml` states no DB password is stored as a GitHub secret; deploy uses WIF and Secret Manager

## Webhooks & Callbacks

**Incoming:**
- None implemented for application product flows
  - No webhook routers or callback endpoints were detected under `backend/app/api/`
  - Current backend endpoints are `/healthz` and `/readyz` in `backend/app/main.py`

**Outgoing:**
- None implemented for application product flows
  - No outbound webhook clients, queue publishers, email/SMS sends, payment callbacks, or AI provider calls were detected
  - CI/CD performs outbound calls to GitHub Actions services, Artifact Registry, Cloud Run, and smoke-test HTTP endpoints through `.github/workflows/ci.yml` and `.github/workflows/deploy.yml`

---

*Integration audit: 2026-05-16*
