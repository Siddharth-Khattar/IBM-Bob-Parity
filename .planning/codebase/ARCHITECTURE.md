<!-- refreshed: 2026-05-16 -->
# Architecture

**Analysis Date:** 2026-05-16

## System Overview

```text
+-------------------------------------------------------------+
|              Brownfield Scaffold for Parity-Explore          |
|     Product capability is not implemented in this repo.      |
+------------------+------------------+-----------------------+
|   React SPA      |   FastAPI API     |    Shared API SDK      |
| `frontend/src`   | `backend/app`     | `shared/api`           |
+--------+---------+--------+---------+----------+------------+
         |                  |                     |
         v                  v                     v
+-------------------------------------------------------------+
|                Runtime and Deployment Scaffolding            |
| `Makefile`, `docker-bake.hcl`, `.github/workflows`,          |
| `infra/terraform`                                            |
+----------------------------+--------------------------------+
                             |
                             v
+-------------------------------------------------------------+
|  Local and Cloud Infrastructure                              |
|  Compose Postgres, Cloud Run, Cloud SQL, Artifact Registry,   |
|  Secret Manager, Workload Identity Federation                 |
|  `infra/terraform/main.tf`                                   |
+-------------------------------------------------------------+
```

This repository is a production-oriented template/scaffold, not an implemented Parity-Explore product. The implemented runtime behavior is limited to a React landing page, a design-system route, a not-found route, FastAPI liveness/readiness endpoints, API generation plumbing, database session/migration scaffolding, and deployment infrastructure. Do not infer validated product features from placeholder names such as "Items" in `frontend/src/components/layout/app-shell-sidebar.tsx`, `frontend/src/components/layout/app-shell-topbar.tsx`, `frontend/src/api/items.ts`, `README.md`, or `.github/workflows/deploy.yml`.

## Component Responsibilities

| Component | Responsibility | File |
|-----------|----------------|------|
| React boot entry | Configure the generated API client base URL and mount providers/router/error boundary. | `frontend/src/main.tsx` |
| Frontend routing | Own route objects for `/`, `/design-system`, and wildcard not-found behavior. | `frontend/src/app/router.tsx` |
| Route wrappers | Provide root shell, app-shell layout wrapper, and route-level error boundary. | `frontend/src/app/route-elements.tsx` |
| Provider boundary | Compose theme, tooltip, TanStack Query, and diagnostics providers. | `frontend/src/app/providers.tsx` |
| App shell | Provide persistent left/right shell and top bar for future app routes. | `frontend/src/components/layout/app-shell.tsx` |
| Design system page | Render live token/component reference used as the main scaffold surface. | `frontend/src/pages/design-system-page.tsx` |
| Global design tokens | Define Tailwind v4 theme, shadcn tokens, fonts, palette, utilities. | `frontend/src/styles/globals.css` |
| API adapter placeholder | Intended thin wrapper over generated SDK, but current generated SDK has only health probes. | `frontend/src/api/items.ts` |
| FastAPI factory | Configure logging, lifespan, middleware, router mounting, health/readiness endpoints. | `backend/app/main.py` |
| API router aggregate | Reserve `/api/v1` as the product API namespace. It currently has no sub-routers. | `backend/app/api/v1/router.py` |
| Settings | Parse typed `APP_*` config and enforce production safety checks. | `backend/app/config.py` |
| DB session lifecycle | Own async engine singleton, request-scoped session dependency, commit/rollback contract. | `backend/app/db/session.py` |
| ORM metadata | Provide SQLAlchemy declarative base and stable naming convention. | `backend/app/db/base.py` |
| Alembic environment | Wire migrations to app settings and SQLAlchemy metadata. | `backend/app/db/migrations/env.py` |
| Shared API contract | Store committed OpenAPI JSON and generated TypeScript SDK. | `shared/api/openapi.json`, `shared/api/generated/sdk.gen.ts` |
| API generation script | Dump backend OpenAPI and regenerate committed SDK artifacts. | `scripts/gen-api.sh` |
| Local orchestration | Fan out install, codegen, checks, tests, build, compose, and migration commands. | `Makefile` |
| Cloud infrastructure | Define GCP services, Cloud Run backend/frontend, migration job, Cloud SQL, secrets, WIF. | `infra/terraform/main.tf` |
| CI and deploy | Run gates, build images, deploy Cloud Run services, run migrations, smoke test probes. | `.github/workflows/ci.yml`, `.github/workflows/deploy.yml` |

## Pattern Overview

**Overall:** Multi-service scaffold with a generated API contract boundary.

**Key Characteristics:**
- The frontend is a React 19 SPA with route modules, provider composition, a design-system surface, and shadcn-style component primitives under `frontend/src`.
- The backend is a FastAPI app factory with explicit lifespan ownership of an async SQLAlchemy engine under `backend/app/main.py` and `backend/app/db/session.py`.
- The frontend/backend contract is intended to flow through OpenAPI: backend routes produce `shared/api/openapi.json`, `scripts/gen-api.sh` regenerates `shared/api/generated/**`, and frontend feature code imports through stable adapters in `frontend/src/api`.
- Infrastructure is part of the scaffold: Dockerfiles, Make targets, GitHub Actions, and Terraform are first-class setup surfaces.
- Product domain code is intentionally absent. `backend/app/services/__init__.py`, `backend/app/db/models/__init__.py`, and `backend/app/api/v1/router.py` are empty extension points.

## Layers

**Frontend app layer:**
- Purpose: Browser app composition, routing, page shells, and global providers.
- Location: `frontend/src/app`, `frontend/src/main.tsx`
- Contains: `AppProviders`, `AppErrorBoundary`, route objects, route wrappers, diagnostics.
- Depends on: React, React Router, TanStack Query, next-themes, generated API client config.
- Used by: Vite app entry in `frontend/src/main.tsx`.

**Frontend UI/design layer:**
- Purpose: Design-system primitives, layout shell, tokens, font assets, and demos.
- Location: `frontend/src/components`, `frontend/src/pages/design-system-page.tsx`, `frontend/src/styles/globals.css`, `docs/DESIGN_SYSTEM.md`
- Contains: shadcn-derived primitives, sidebar primitives, top bar, theme toggle, landing/design/not-found pages.
- Depends on: Tailwind v4, Radix UI, lucide-react, motion, next-themes.
- Used by: Route elements and pages in `frontend/src/app/router.tsx`.

**Frontend API adapter layer:**
- Purpose: Give pages stable, app-specific API names while generated SDK signatures can churn.
- Location: `frontend/src/api`
- Contains: `frontend/src/api/items.ts`.
- Depends on: `@shared/api/generated/sdk.gen` and `@shared/api/generated/types.gen`.
- Used by: Future pages should import adapters from `frontend/src/api`, not generated files directly.
- Scaffold caveat: `frontend/src/api/items.ts` references `createItemApiV1ItemsPost`, `listItemsApiV1ItemsGet`, and `ItemRead`, while `shared/api/generated/sdk.gen.ts` and `shared/api/generated/types.gen.ts` currently expose only health/readiness symbols.

**Shared API contract layer:**
- Purpose: Committed machine-readable API contract and generated TypeScript SDK.
- Location: `shared/api/openapi.json`, `shared/api/generated`, `shared/package.json`
- Contains: OpenAPI JSON, generated SDK/types/schemas/client helpers.
- Depends on: `@hey-api/openapi-ts`, FastAPI OpenAPI output.
- Used by: Frontend API adapters via `@shared/*` alias from `frontend/tsconfig.paths.json`.

**Backend HTTP layer:**
- Purpose: Own app factory, HTTP middleware, CORS, health/readiness endpoints, and router mounting.
- Location: `backend/app/main.py`, `backend/app/middleware.py`, `backend/app/api`
- Contains: `create_app`, `RequestContextMiddleware`, empty `api_router` namespace, health DTO usage.
- Depends on: FastAPI, Starlette ASGI contracts, SQLAlchemy readiness query, settings/logging modules.
- Used by: Uvicorn factory command in `backend/Dockerfile` and `backend/Makefile`.

**Backend domain extension layer:**
- Purpose: Reserved feature implementation boundary for routers, services, schemas, and models.
- Location: `backend/app/api/v1`, `backend/app/services`, `backend/app/schemas`, `backend/app/db/models`
- Contains: Only health schema and empty service/model packages at the mapped state.
- Depends on: `DbSession` dependency in `backend/app/api/deps.py`, SQLAlchemy `Base`, Pydantic DTOs.
- Used by: Future product routers mounted from `backend/app/api/v1/router.py`.

**Backend persistence layer:**
- Purpose: Manage async SQLAlchemy engine/session lifecycle and Alembic migrations.
- Location: `backend/app/db`
- Contains: `Base`, `lifespan_engine`, `get_session`, `get_engine`, Alembic env/template.
- Depends on: SQLAlchemy asyncio, asyncpg or aiosqlite, Pydantic settings.
- Used by: `backend/app/main.py`, future services, Alembic CLI.

**Operational layer:**
- Purpose: Standardize local development, code generation, validation, builds, CI/CD, and cloud resources.
- Location: `Makefile`, `backend/Makefile`, `frontend/Makefile`, `scripts`, `.github/workflows`, `infra/terraform`, `docker-bake.hcl`, `backend/Dockerfile`, `frontend/Dockerfile`
- Contains: Make targets, Docker builds, Terraform resources, GitHub Actions gates/deploy.
- Depends on: Bun, uv, Docker Buildx, Terraform, Google Cloud.
- Used by: Developers, CI, deploy pipeline.

**GSD workflow layer:**
- Purpose: Local planning and mapper workflow definitions for agent workflows.
- Location: `.codex/skills/gsd-map-codebase/SKILL.md`, `.codex/get-shit-done/workflows/map-codebase.md`, `.planning/codebase`
- Contains: Mapping skill contract and output document conventions.
- Depends on: GSD tooling, not app runtime.
- Used by: Planning/execution agents. It must not be imported by frontend or backend code.

## Data Flow

### Frontend Boot Path

1. Browser loads `frontend/index.html`, then Vite bundle enters `frontend/src/main.tsx`.
2. `apiClient.setConfig` applies the base URL from validated env (`frontend/src/main.tsx:17`, `frontend/src/config/env.ts`).
3. React mounts `AppErrorBoundary`, `AppProviders`, and `RouterProvider` (`frontend/src/main.tsx:27`).
4. `routes` selects `LandingPage`, `DesignSystemPage` through `AppShellLayout`, or `NotFoundPage` (`frontend/src/app/router.tsx:10`).
5. App-shell routes render through `RootLayout` and `AppShellLayout` (`frontend/src/app/route-elements.tsx:7`, `frontend/src/app/route-elements.tsx:21`).

### Backend Health/Readiness Path

1. Uvicorn loads the FastAPI factory `app.main:create_app` (`backend/app/main.py:21`).
2. `create_app` configures logging, middleware, CORS, and mounts `api_router` under `/api` (`backend/app/main.py:57`).
3. Lifespan creates a process-wide async engine via `lifespan_engine` (`backend/app/db/session.py:24`).
4. `/healthz` returns `{"status": "ok"}` without database access (`backend/app/main.py:67`).
5. `/readyz` runs `SELECT 1` through `get_engine()` and returns `{"status": "ready"}` when the pool can reach the database (`backend/app/main.py:76`).

### API Contract Generation Flow

1. Backend OpenAPI is dumped from checked-out backend code through `make -C backend openapi` (`backend/Makefile`).
2. `scripts/gen-api.sh` writes `shared/api/openapi.json` and runs frontend `bun run gen:api` via `frontend/openapi-ts.config.ts`.
3. `shared/api/generated/**` is committed and consumed by `frontend/src/api/*`.
4. `make gen-api-check` runs codegen and fails on diffs under `shared/api` (`Makefile`).

### Intended Feature Addition Flow

1. Add models under `backend/app/db/models/<feature>.py` and re-export them from `backend/app/db/models/__init__.py`.
2. Add DTOs under `backend/app/schemas/<feature>.py`.
3. Add service functions under `backend/app/services/<feature>.py` that accept `AsyncSession`; keep commit/rollback in `backend/app/db/session.py`.
4. Add thin FastAPI routers under `backend/app/api/v1/<feature>.py` and mount them in `backend/app/api/v1/router.py`.
5. Generate and review Alembic migrations under `backend/app/db/migrations/versions`.
6. Run `make gen-api`, then create frontend adapters under `frontend/src/api/<feature>.ts`.
7. Add pages under `frontend/src/pages/<feature>-page.tsx`, route them in `frontend/src/app/router.tsx`, and wire shell metadata in `frontend/src/components/layout/app-shell-topbar.tsx`.

**State Management:**
- Browser server state is centralized in a TanStack `QueryClient` at `frontend/src/lib/query-client.ts`.
- Theme state is delegated to `next-themes` through `frontend/src/app/providers.tsx` and reflected in CSS variables from `frontend/src/styles/globals.css`.
- Backend settings are memoized with `lru_cache` in `backend/app/config.py`.
- Backend database state is accessed through a process-wide engine and request-scoped sessions in `backend/app/db/session.py`.
- There is no product-domain state model yet. `backend/app/db/models/__init__.py` exports no ORM models, and `backend/app/db/migrations/versions` contains no committed migration files.

## Key Abstractions

**App factory:**
- Purpose: Make runtime configuration explicit and testable.
- Examples: `backend/app/main.py`, `backend/tests/conftest.py`
- Pattern: `create_app(settings: Settings | None = None)` accepts injected settings for tests.

**Typed settings:**
- Purpose: Keep runtime config validated and centralized.
- Examples: `backend/app/config.py`, `frontend/src/config/env.ts`
- Pattern: Pydantic settings for backend, Zod validation for public Vite env.

**Request context middleware:**
- Purpose: Assign/propagate request id and emit access logs per request.
- Examples: `backend/app/middleware.py`, `backend/app/logging.py`
- Pattern: ASGI middleware wraps `send` to add `x-request-id`; structlog context emits JSON/console logs.

**Session dependency:**
- Purpose: Define one transaction boundary for each request handler using `DbSession`.
- Examples: `backend/app/db/session.py`, `backend/app/api/deps.py`
- Pattern: Dependency yields `AsyncSession`, commits on success, rolls back on exception.

**Generated API boundary:**
- Purpose: Keep frontend compile-time API types aligned with backend OpenAPI.
- Examples: `shared/api/openapi.json`, `shared/api/generated/sdk.gen.ts`, `frontend/openapi-ts.config.ts`, `scripts/gen-api.sh`
- Pattern: Regenerate generated files; wrap calls in `frontend/src/api/*`.

**UI primitive system:**
- Purpose: Keep visual language reusable before product screens exist.
- Examples: `frontend/src/components/ui/button.tsx`, `frontend/src/components/ui/sidebar.tsx`, `frontend/src/styles/globals.css`, `docs/DESIGN_SYSTEM.md`
- Pattern: shadcn-style components use `cn` from `frontend/src/lib/utils.ts`, Tailwind tokens, Radix slots/primitives, and lucide icons.

**App shell:**
- Purpose: Provide a persistent navigation/workspace frame for future authenticated-feeling product routes.
- Examples: `frontend/src/components/layout/app-shell.tsx`, `frontend/src/components/layout/app-shell-sidebar.tsx`, `frontend/src/components/layout/app-shell-topbar.tsx`
- Pattern: Route metadata drives top-bar labels; sidebar links are placeholders until real routes exist.

## Entry Points

**Frontend browser app:**
- Location: `frontend/src/main.tsx`
- Triggers: Browser loads Vite bundle from `frontend/index.html`.
- Responsibilities: Configure API client, mount app providers, route tree, and global CSS.

**Frontend router:**
- Location: `frontend/src/app/router.tsx`
- Triggers: `RouterProvider` in `frontend/src/main.tsx`.
- Responsibilities: Register navigable routes and error element. `/app` is not registered in the route tree at the mapped state.

**Backend API process:**
- Location: `backend/app/main.py`
- Triggers: `uvicorn app.main:create_app --factory` from `backend/Dockerfile` and `backend/Makefile`.
- Responsibilities: Build FastAPI instance, own lifespan, middleware, router mounting, health/readiness.

**Backend migrations:**
- Location: `backend/app/db/migrations/env.py`, `backend/alembic.ini`
- Triggers: `make migrate`, `make migration`, deploy workflow migration job.
- Responsibilities: Compare `Base.metadata` with target database and apply schema migrations.

**API generation:**
- Location: `scripts/gen-api.sh`
- Triggers: `make gen-api`, `make gen-api-check`, CI.
- Responsibilities: Dump OpenAPI, validate JSON, regenerate TypeScript SDK, mark generated runtime helper trees with `// @ts-nocheck`.

**Local orchestration:**
- Location: `Makefile`
- Triggers: Developer `make` commands.
- Responsibilities: Compose lifecycle, dependency installation, codegen, lint/type/test/build fan-out, image bake.

**CI:**
- Location: `.github/workflows/ci.yml`
- Triggers: Push to `main`, pull requests.
- Responsibilities: Run `make ci`, upload generated API artifacts, build images with Buildx.

**Deploy:**
- Location: `.github/workflows/deploy.yml`
- Triggers: Successful CI workflow on `main` or manual dispatch.
- Responsibilities: Authenticate to GCP via WIF, push images, run migrations, deploy Cloud Run backend/frontend, configure CORS, smoke test endpoints.

**Terraform:**
- Location: `infra/terraform/main.tf`
- Triggers: Operator `terraform apply`.
- Responsibilities: Provision GCP APIs, Artifact Registry, WIF, Cloud SQL, Secret Manager, Cloud Run services, migration job, public invoker bindings.

## Architectural Constraints

- **Threading:** Frontend is browser event-loop based; backend request handling is async FastAPI/SQLAlchemy on the ASGI event loop. No worker queues are implemented.
- **Global state:** Backend database engine and session factory are module-level singletons in `backend/app/db/session.py`; request id is a `ContextVar` in `backend/app/logging.py`; frontend query cache singleton lives in `frontend/src/lib/query-client.ts`.
- **Circular imports:** No circular dependency chain is visible in mapped source imports. Keep backend layering one-way: `api -> services -> db/models`, with `schemas` as DTOs.
- **Runtime schema changes:** Runtime startup never creates tables; schema changes flow through Alembic in `backend/app/db/migrations`.
- **API contract sync:** Backend API changes require `make gen-api` so `shared/api/openapi.json` and `shared/api/generated/**` stay aligned.
- **Generated code:** Do not hand-edit `shared/api/generated/**`; use `scripts/gen-api.sh` and adapters in `frontend/src/api`.
- **Secret boundaries:** `.env`, `.env.*`, and Terraform tfvars-style files are secret-shaped; map their existence only and keep values out of docs and code review output.
- **Scaffold boundary:** Do not treat `/app`, items APIs, or the "items demo" wording as implemented product capability. The implemented routes are `/`, `/design-system`, wildcard not-found, `/healthz`, `/readyz`, and OpenAPI docs when enabled.

## Anti-Patterns

### Treating Scaffold Labels as Product Features

**What happens:** Code and docs contain "Items" placeholders in `frontend/src/components/layout/app-shell-sidebar.tsx`, `frontend/src/components/layout/app-shell-topbar.tsx`, `frontend/src/api/items.ts`, `README.md`, `docs/REPO.md`, and `.github/workflows/deploy.yml`.
**Why it's wrong:** The current backend has no `/api/v1/items` router, `shared/api/openapi.json` contains only health/readiness paths, and `frontend/src/app/router.tsx` does not register `/app`.
**Do this instead:** Treat these files as scaffold guidance. Build real Parity-Explore behavior through `backend/app/api/v1/<feature>.py`, `backend/app/services/<feature>.py`, `backend/app/db/models/<feature>.py`, `backend/app/schemas/<feature>.py`, `scripts/gen-api.sh`, and `frontend/src/pages/<feature>-page.tsx`.

### Importing Generated SDK Directly from Pages

**What happens:** Feature pages could import `@shared/api/generated/*` directly.
**Why it's wrong:** Generated SDK names can change when OpenAPI changes, causing churn across UI code.
**Do this instead:** Add stable adapters in `frontend/src/api/<feature>.ts` following the intended pattern in `frontend/src/api/items.ts`.

### Committing ORM Models Without Alembic Visibility

**What happens:** A model is added under `backend/app/db/models` but not re-exported from `backend/app/db/models/__init__.py`.
**Why it's wrong:** `backend/app/db/migrations/env.py` imports `app.db.models` for metadata registration; missing exports can make Alembic autogenerate miss tables.
**Do this instead:** Re-export every model module from `backend/app/db/models/__init__.py` and generate migrations under `backend/app/db/migrations/versions`.

### Committing Business Logic in Routers

**What happens:** Future router handlers directly embed SQL or domain workflows.
**Why it's wrong:** The scaffold's backend separation expects thin routers and service functions that accept `AsyncSession`.
**Do this instead:** Keep routers in `backend/app/api/v1`, use `DbSession` from `backend/app/api/deps.py`, and delegate use cases to `backend/app/services/<feature>.py`.

## Error Handling

**Strategy:** Fail fast at app boundaries, log structured diagnostics, and keep typed errors near adapters.

**Patterns:**
- Backend startup/config failures are raised through Pydantic validators in `backend/app/config.py`.
- Backend request failures are logged by `RequestContextMiddleware` in `backend/app/middleware.py` and re-raised.
- Backend route errors use FastAPI defaults; only health/readiness endpoints are implemented.
- Frontend render failures are caught by `AppErrorBoundary` in `frontend/src/app/app-error-boundary.tsx`.
- Frontend route errors are displayed through `RouteErrorBoundary` in `frontend/src/app/route-elements.tsx`.
- Frontend unhandled browser errors/rejections are logged through `frontend/src/app/app-diagnostics.tsx`.
- Frontend API adapters should throw typed adapter errors like `ApiError` in `frontend/src/api/items.ts`.

## Cross-Cutting Concerns

**Logging:** Backend uses structlog configured in `backend/app/logging.py` with JSON in production and request-id injection from `backend/app/middleware.py`. Frontend uses a local structured console logger with redaction in `frontend/src/lib/logger.ts`.

**Validation:** Backend configuration uses Pydantic settings in `backend/app/config.py`; backend DTOs use Pydantic models under `backend/app/schemas`; frontend env validation uses Zod in `frontend/src/config/env.ts`; form validation dependencies are present through React Hook Form and Zod but no product forms are implemented.

**Authentication:** Not implemented. Cloud Run services are publicly invokable in `infra/terraform/main.tf`; comments there frame this as prototype scope. No frontend auth provider, backend auth dependency, session model, or identity integration exists.

**Observability:** Request id propagation, access logs, browser diagnostics, CI logs, and deploy smoke tests are present. No external error tracking or metrics backend is wired.

**Product capability boundary:** The scaffold can run, render, generate clients, connect to a database, and deploy. It does not yet implement Parity-Explore entities, workflows, API routes, persistence models, AI flows, or user-authenticated product surfaces.

---

*Architecture analysis: 2026-05-16*
