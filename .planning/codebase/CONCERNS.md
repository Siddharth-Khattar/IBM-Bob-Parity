# Codebase Concerns

**Analysis Date:** 2026-05-16

## Tech Debt

**Generated client workflow patches vendor output with `@ts-nocheck`:**
- Issue: `scripts/gen-api.sh` mutates generated runtime files under `shared/api/generated/client/**` and `shared/api/generated/core/**` by adding `// @ts-nocheck` because the vendor helpers do not satisfy the repo's strict TypeScript settings.
- Files: `scripts/gen-api.sh`, `shared/api/generated/client.gen.ts`, `shared/api/generated/client/**`, `shared/api/generated/core/**`, `frontend/tsconfig.app.json`
- Impact: Strict checks still protect app-facing SDK/types, although runtime helper drift can bypass compiler guarantees and may hide generator incompatibilities during OpenAPI upgrades.
- Fix approach: Keep generated runtime files isolated from app code. When upgrading `@hey-api/openapi-ts` or TypeScript, verify whether the patch is still needed and prefer generator configuration over post-processing if supported.

**Design system showcase is a large mixed-purpose page:**
- Issue: `frontend/src/pages/design-system-page.tsx` is an 826-line page containing typography, color, controls, cards, sidebar examples, and motion demos in one file.
- Files: `frontend/src/pages/design-system-page.tsx`, `docs/DESIGN_SYSTEM.md`
- Impact: Visual changes are harder to review safely, and future feature work may copy long showcase code instead of extracting stable components.
- Fix approach: Keep reusable primitives in `frontend/src/components/ui/**` and split showcase-only sections into small local components when design-system edits grow beyond narrow token changes.

**Template initialization leaves generated API artifacts untouched:**
- Issue: `scripts/init-project.sh` intentionally does not regenerate `shared/api/openapi.json` or `shared/api/generated/**` after project identity edits.
- Files: `scripts/init-project.sh`, `shared/api/openapi.json`, `shared/api/generated/**`, `README.md`
- Impact: A fork can retain Parity-named API metadata or stale SDK output until `make gen-api` is run, which can confuse first-run validation.
- Fix approach: Keep `make gen-api` as an explicit required step after initialization, and document that generated API artifacts are scaffold artifacts until regenerated.

## Known Bugs

**Stale Python bytecode from removed items implementation is present locally:**
- Symptoms: Ignored `__pycache__` files reference removed item modules and tests, including `backend/app/api/v1/__pycache__/items.*.pyc`, `backend/app/services/__pycache__/items.*.pyc`, `backend/app/db/models/__pycache__/item.*.pyc`, and `backend/tests/__pycache__/test_items.*.pyc`.
- Files: `backend/app/api/v1/__pycache__/items.cpython-313.pyc`, `backend/app/services/__pycache__/items.cpython-313.pyc`, `backend/app/db/models/__pycache__/item.cpython-313.pyc`, `backend/tests/__pycache__/test_items.cpython-313-pytest-9.0.3.pyc`, `.gitignore`
- Trigger: Search the working tree without excluding ignored cache directories.
- Workaround: Ignore cache output in analysis and clean with `make -C backend clean` when local stale bytecode causes confusion.

## Security Considerations

**No application authentication or authorization exists:**
- Risk: Future API endpoints added under `backend/app/api/v1/**` are public by default unless developers add auth dependencies. The current frontend shell is "authenticated-feeling" only in copy and layout.
- Files: `backend/app/api/deps.py`, `backend/app/api/v1/router.py`, `backend/app/main.py`, `frontend/src/pages/landing-page.tsx`, `infra/terraform/main.tf`
- Current mitigation: None at application level. CORS can restrict browser origins, but it is not an authorization boundary.
- Recommendations: Add an explicit auth strategy before adding user data. Provide FastAPI dependencies in `backend/app/api/deps.py`, route tests for unauthorized access, and frontend provider state in `frontend/src/app/providers.tsx`.

**Cloud Run backend and frontend are public by Terraform default:**
- Risk: Terraform grants `roles/run.invoker` to `allUsers` for both services, and deploy keeps `--allow-unauthenticated` for backend and frontend.
- Files: `infra/terraform/main.tf`, `.github/workflows/deploy.yml`, `infra/terraform/README.md`
- Current mitigation: Comments mark this as prototype scope, and production docs are disabled through `APP_DOCS_ENABLED=false`.
- Recommendations: For real Parity-Explore deployments, remove public backend invocation, put backend behind IAP or an authenticated proxy, and make unauthenticated access an explicit product decision.

**Cloud SQL is created with public IPv4 enabled and deletion protection disabled:**
- Risk: `google_sql_database_instance.postgres` enables public IPv4 and sets `deletion_protection = false`, which is convenient for prototypes but weak for durable production environments.
- Files: `infra/terraform/main.tf`, `infra/terraform/variables.tf`, `infra/terraform/README.md`
- Current mitigation: Cloud Run connects through the Cloud SQL Unix socket using Secret Manager, and database credentials are marked sensitive in Terraform variables.
- Recommendations: For production, prefer private IP where feasible, enable deletion protection, add backup/maintenance settings, and split prototype defaults from production defaults.

**Runtime services use the Google Compute default service account:**
- Risk: Cloud Run secret access and Cloud SQL client roles are granted to the project default compute service account instead of a narrowly scoped runtime service account.
- Files: `infra/terraform/main.tf`
- Current mitigation: Only Secret Manager accessor and Cloud SQL client roles are granted by this Terraform file, although the default account may carry broader project-level permissions outside Terraform.
- Recommendations: Create dedicated backend and migration service accounts, grant only needed roles, and configure Cloud Run services/jobs to use them.

**Frontend logs can include full URL, user agent, error stack, and query variables:**
- Risk: `frontend/src/lib/logger.ts` serializes browser URL, user agent, error stack, and context objects. `frontend/src/lib/query-client.ts` logs query keys and mutation variables after key-based redaction.
- Files: `frontend/src/lib/logger.ts`, `frontend/src/lib/query-client.ts`
- Current mitigation: Keys matching authorization, cookie, password, secret, token, API key, or session are redacted recursively, and production defaults to warn-level logging in `frontend/src/config/env.ts`.
- Recommendations: Treat logger context as public-by-default. Avoid passing PII, prompts, uploaded content, or credentials into query keys and mutation variables.

**Nginx serves the SPA without explicit browser security headers:**
- Risk: The runtime config disables server tokens but does not set CSP, frame, referrer, permissions, or MIME-sniffing headers.
- Files: `frontend/nginx.conf`, `frontend/Dockerfile`
- Current mitigation: Static assets are served from the app container with no dynamic HTML templating beyond `PORT`.
- Recommendations: Add a product-appropriate CSP and standard security headers before serving real user workflows.

## Performance Bottlenecks

**Readiness probes perform a database round trip:**
- Problem: `/readyz` opens a SQLAlchemy connection and executes `SELECT 1` for every readiness request.
- Files: `backend/app/main.py`, `backend/app/db/session.py`, `.github/workflows/deploy.yml`, `backend/Dockerfile`
- Cause: Readiness intentionally proves database reachability rather than only process health.
- Improvement path: Keep this for scaffold correctness, but avoid high-frequency external polling against `/readyz`. If product traffic grows, expose separate shallow liveness and dependency health endpoints with clear probe intervals.

**Request middleware logs every HTTP request synchronously through Python logging:**
- Problem: `RequestContextMiddleware` emits a structured access log for every request and logs exceptions with stack traces.
- Files: `backend/app/middleware.py`, `backend/app/logging.py`
- Cause: The scaffold favors observability over minimizing per-request overhead.
- Improvement path: Keep access logs for early development, then add sampling or route-level exclusions for high-volume static/noisy endpoints if backend traffic grows.

**Large Lottie and motion assets sit in the first app surface area:**
- Problem: The not-found mascot and animated theme toggler add motion/runtime code even though there is no product workflow yet.
- Files: `frontend/src/components/not-found/not-found-mascot-lottie.tsx`, `frontend/public/lottie/not-found-mascot.json`, `frontend/src/components/ui/animated-theme-toggler.tsx`, `frontend/vite.config.ts`
- Cause: The design system includes polished visual scaffolding and pre-bundles `@lottiefiles/dotlottie-react`.
- Improvement path: Keep visual assets out of critical product routes unless needed. Use lazy loading for route-specific animation and verify bundle impact during feature work.

**Terraform provisions a minimal Cloud SQL tier and max two Cloud Run instances:**
- Problem: `db-f1-micro` and `max_instance_count = 2` are prototype-friendly capacity defaults.
- Files: `infra/terraform/variables.tf`, `infra/terraform/main.tf`
- Cause: Scaffold defaults optimize cost and simplicity.
- Improvement path: Model production capacity explicitly per environment. Tune Cloud Run concurrency, max instances, Cloud SQL tier, pool size, and overflow together.

## Fragile Areas

**API contract synchronization is the main cross-service failure point:**
- Files: `backend/app/main.py`, `scripts/gen-api.sh`, `shared/api/openapi.json`, `shared/api/generated/**`, `Makefile`
- Why fragile: Backend routes generate the OpenAPI contract, frontend adapters import generated symbols, and `make gen-api-check` fails if generated files drift.
- Safe modification: Add or remove backend routes first, run `make gen-api`, update frontend adapters, then run `make typecheck` and route/API tests.
- Test coverage: Backend OpenAPI availability is tested in `backend/tests/test_health.py`, but there is no frontend adapter test or contract test that imports every `frontend/src/api/**` module.

**Alembic autogenerate depends on manual model re-exports:**
- Files: `backend/app/db/models/__init__.py`, `backend/app/db/migrations/env.py`, `docs/REPO.md`
- Why fragile: `backend/app/db/models/__init__.py` currently exports no models. Future models are invisible to Alembic unless developers remember to import and re-export them there.
- Safe modification: Add each model under `backend/app/db/models/`, import it from `backend/app/db/models/__init__.py`, then generate and review a migration.
- Test coverage: `backend/tests/conftest.py` runs Alembic upgrades, but with no model/migration coverage beyond an empty schema path.

**Global backend engine state is lifecycle-sensitive:**
- Files: `backend/app/db/session.py`, `backend/app/main.py`, `backend/tests/conftest.py`
- Why fragile: `_engine` and `_session_factory` are module-level globals that are only initialized inside the FastAPI lifespan. Calling DB dependencies outside lifespan raises runtime errors.
- Safe modification: Keep all request tests inside `app.router.lifespan_context(app)` as done in `backend/tests/conftest.py`. Avoid importing `get_engine()` in module initialization code.
- Test coverage: Health tests cover readiness inside lifespan, but no tests cover failure paths for calling DB dependencies before startup or after shutdown.

**Deployment relies on CI artifact handoff for generated API state:**
- Files: `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`, `shared/api/generated/**`, `scripts/gen-api.sh`
- Why fragile: Deploy downloads `generated-api` from the CI workflow for workflow-run deploys and regenerates only for manual dispatch. If the artifact is missing or stale, frontend builds can use the wrong API client.
- Safe modification: Keep CI and deploy workflow refs aligned, and prefer regenerating from checked-out backend code when artifact provenance is uncertain.
- Test coverage: CI uploads the generated artifact, but no workflow step verifies that the deployed frontend bundle calls only paths present in the deployed backend schema.

**Frontend shell navigation and product routes are hard-coded in several places:**
- Files: `frontend/src/app/router.tsx`, `frontend/src/components/layout/app-shell-sidebar.tsx`, `frontend/src/components/layout/app-shell.tsx`, `frontend/src/components/layout/app-shell-topbar.tsx`, `frontend/src/app/router.test.tsx`
- Why fragile: Adding or removing routes requires coordinated edits in router, sidebar, overlay sidebar, metadata, and tests.
- Safe modification: Keep route metadata in one shared structure when product routes are added, then derive sidebar items and topbar labels from it.
- Test coverage: `frontend/src/app/router.test.tsx` covers `/`, `/design-system`, and unknown routes only.

## Scaling Limits

**Single-environment Terraform layout:**
- Current capacity: One GCP project/region/app name set per Terraform state.
- Limit: Staging, preview, and production environments require manual layering outside the provided Terraform modules.
- Scaling path: Split environments through modules, workspaces, or separate state prefixes, and make environment-specific values explicit.
- Files: `infra/terraform/main.tf`, `infra/terraform/variables.tf`, `infra/terraform/README.md`

**Database pool defaults are static:**
- Current capacity: Backend defaults to pool size 5 and max overflow 10 per process.
- Limit: Scaling Cloud Run instances without matching Cloud SQL connection limits can exhaust database connections.
- Scaling path: Tune `APP_DB_POOL_SIZE`, `APP_DB_MAX_OVERFLOW`, Cloud Run max instances, and Cloud SQL tier together.
- Files: `backend/app/config.py`, `backend/app/db/session.py`, `infra/terraform/main.tf`

**No domain model or product data boundary exists:**
- Current capacity: Only health schemas and empty model/service packages exist.
- Limit: There is no established pattern for Parity-Explore entities, ownership, tenancy, permissions, or data retention.
- Scaling path: Define domain packages and service boundaries before adding multiple product endpoints.
- Files: `backend/app/schemas/health.py`, `backend/app/services/__init__.py`, `backend/app/db/models/__init__.py`, `backend/app/api/v1/router.py`

## Dependencies at Risk

**Very new runtime/toolchain versions increase scaffold churn:**
- Risk: The stack uses Python 3.13, Bun 1.3.x, React 19, Vite 8, TypeScript 6, Tailwind 4, Vitest 4, and Postgres 18. These choices can be correct for a template, although they tend to expose ecosystem and generator compatibility issues sooner.
- Impact: Generator output, testing libraries, Docker images, and CI action behavior may shift quickly.
- Migration plan: Keep lockfiles committed, run `make ci` after dependency upgrades, and isolate dependency upgrade phases from product feature phases.
- Files: `backend/pyproject.toml`, `backend/uv.lock`, `frontend/package.json`, `bun.lock`, `.github/workflows/ci.yml`, `docker-compose.yml`

**OpenAPI generator output compatibility is already patched locally:**
- Risk: The codegen path relies on post-processing generated vendor files with `@ts-nocheck`.
- Impact: Upgrading `@hey-api/openapi-ts`, `@hey-api/client-fetch`, or TypeScript can change generated file layout and break `scripts/gen-api.sh`.
- Migration plan: Pin generator changes to a dedicated update, run `make gen-api`, inspect `shared/api/generated/**`, and run `make typecheck`.
- Files: `frontend/openapi-ts.config.ts`, `scripts/gen-api.sh`, `shared/package.json`, `shared/api/generated/**`

**Pinned GitHub Actions reduce supply-chain drift but require active maintenance:**
- Risk: Workflows pin actions by SHA, which is strong for supply-chain integrity but can lag security updates.
- Impact: CI or deploy can break when pinned actions stop supporting platform requirements, especially with forced Node 24 behavior.
- Migration plan: Keep Dependabot active for GitHub Actions and review action SHA updates as security maintenance.
- Files: `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`, `.github/dependabot.yml`

## Missing Critical Features

**No real Parity-Explore product feature exists in source:**
- Problem: The repo contains a design-system page, app shell, health checks, generated API plumbing, and infrastructure. It does not contain product pages, product API routes, domain models, real user workflows, ingestion, search, analytics, or AI behavior.
- Blocks: Product planning must start from requirements and domain modeling instead of assuming a working MVP exists.
- Files: `frontend/src/pages/design-system-page.tsx`, `frontend/src/app/router.tsx`, `backend/app/api/v1/router.py`, `backend/app/services/__init__.py`, `backend/app/db/models/__init__.py`, `shared/api/openapi.json`

**No auth, account, or tenant model exists:**
- Problem: There are no users, sessions, roles, organizations, or authorization policies.
- Blocks: Any workflow involving private user data, collaborative projects, or deployed API mutation.
- Files: `backend/app/api/deps.py`, `backend/app/api/v1/router.py`, `frontend/src/app/providers.tsx`, `infra/terraform/main.tf`

**No product database schema exists:**
- Problem: Alembic is configured, but no source migration versions or ORM models are present in non-cache source files.
- Blocks: Product data persistence, schema migration validation, and generated API examples.
- Files: `backend/app/db/models/__init__.py`, `backend/app/db/migrations/env.py`, `backend/app/db/migrations/script.py.mako`

**No observability backend is integrated:**
- Problem: Logging exists, but there is no error tracking, metrics exporter, tracing backend, uptime monitor, or frontend telemetry destination.
- Blocks: Production incident response and product usage visibility.
- Files: `backend/app/logging.py`, `backend/app/middleware.py`, `frontend/src/lib/logger.ts`, `frontend/src/app/app-diagnostics.tsx`

## Test Coverage Gaps

**No tests cover product behavior because no product behavior exists:**
- What's not tested: Product workflows, data persistence, validation rules, auth, permissions, and frontend/API integration.
- Files: `backend/tests/test_health.py`, `frontend/src/app/router.test.tsx`, `backend/app/api/v1/router.py`, `frontend/src/app/router.tsx`
- Risk: Future phases may assume scaffold checks prove product readiness.
- Priority: High

**No UI regression or accessibility tests for the design system:**
- What's not tested: Responsive layout, keyboard navigation, color contrast, dark mode, sidebar behavior, motion preferences, and not-found animation loading.
- Files: `frontend/src/pages/design-system-page.tsx`, `frontend/src/components/layout/app-shell-sidebar.tsx`, `frontend/src/components/ui/**`, `frontend/src/components/not-found/not-found-mascot-lottie.tsx`
- Risk: Visual scaffold regressions can pass unit tests.
- Priority: Medium

**No infrastructure tests or policy checks exist:**
- What's not tested: Terraform plan policy, public Cloud Run access, Cloud SQL public IP, default service account usage, deletion protection, and secret access scope.
- Files: `infra/terraform/main.tf`, `infra/terraform/variables.tf`, `.github/workflows/deploy.yml`
- Risk: Prototype security defaults can reach production unchanged.
- Priority: Medium

---

*Concerns audit: 2026-05-16*
