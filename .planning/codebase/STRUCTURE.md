# Codebase Structure

**Analysis Date:** 2026-05-16

## Directory Layout

```text
IBM-Bob-Parity/
|-- .codex/                 # Local GSD skills, workflows, hooks, and agent metadata
|-- .github/                # GitHub Actions CI/deploy workflows and Dependabot config
|-- .githooks/              # Tracked git hooks that call repo Make targets
|-- .planning/codebase/     # GSD codebase mapping documents
|-- assets/                 # Root-level static assets used by scaffold tooling/docs
|-- backend/                # FastAPI backend scaffold with DB/session/migration plumbing
|-- bob_sessions/           # Local session scratch area, no mapped runtime code
|-- docs/                   # Product/design/repo documentation and troubleshooting
|-- frontend/               # React + Vite SPA, design system, shell, routes
|-- infra/terraform/        # GCP Terraform scaffold for Cloud Run, Cloud SQL, WIF, secrets
|-- scripts/                # Repo-wide shell helpers for API generation and project init
|-- shared/                 # Bun workspace package for OpenAPI schema and generated TS SDK
|-- Makefile                # Root orchestration targets
|-- package.json            # Bun workspace root for frontend and shared packages
|-- bun.lock                # Root Bun lockfile
|-- docker-bake.hcl         # Buildx bake definitions
|-- docker-compose.yml      # Local stack definition, do not quote secret-shaped contents
`-- docker-compose.override.yml # Local compose overrides, do not quote secret-shaped contents
```

Generated, cache, and vendor directories are excluded from architectural reasoning: `node_modules`, `frontend/node_modules`, `shared/node_modules`, `backend/.venv`, `backend/.pytest_cache`, `backend/.ruff_cache`, `backend/.uv_cache`, `.git`, Terraform provider caches, and Python `__pycache__` directories.

## Directory Purposes

**Root (`.`):**
- Purpose: Monorepo orchestration and template identity surface.
- Contains: `Makefile`, `package.json`, `bun.lock`, Docker/compose/bake files, `README.md`, `AGENTS.md`.
- Key files: `Makefile`, `package.json`, `docker-bake.hcl`, `README.md`.

**`.codex/`:**
- Purpose: Local GSD workflow and skill definitions for planning/mapping/execution agents.
- Contains: `.codex/skills/**/SKILL.md`, `.codex/get-shit-done/workflows`, `.codex/hooks`, `.codex/agents`.
- Key files: `.codex/skills/gsd-map-codebase/SKILL.md`, `.codex/get-shit-done/workflows/map-codebase.md`.
- Runtime status: Not part of frontend/backend runtime.

**`.planning/codebase/`:**
- Purpose: Generated codebase intelligence documents consumed by GSD planning/execution workflows.
- Contains: `ARCHITECTURE.md`, `STRUCTURE.md`, and peer mapper documents when other agents run.
- Key files: `.planning/codebase/ARCHITECTURE.md`, `.planning/codebase/STRUCTURE.md`.

**`.github/`:**
- Purpose: GitHub automation for validation, image build, dependency updates, and deploy.
- Contains: `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`, `.github/dependabot.yml`.
- Key files: `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`.

**`.githooks/`:**
- Purpose: Local git hooks.
- Contains: Pre-commit hook that delegates to `make precommit`.
- Key files: `.githooks/pre-commit`.

**`backend/`:**
- Purpose: FastAPI backend scaffold.
- Contains: Python project metadata, service Makefile, Dockerfile, Alembic config, app package, tests.
- Key files: `backend/pyproject.toml`, `backend/Makefile`, `backend/Dockerfile`, `backend/alembic.ini`, `backend/app/main.py`.

**`backend/app/`:**
- Purpose: Backend application package.
- Contains: API layer, config, database plumbing, logging, middleware, schemas, services.
- Key files: `backend/app/main.py`, `backend/app/config.py`, `backend/app/middleware.py`, `backend/app/logging.py`.

**`backend/app/api/`:**
- Purpose: FastAPI routing and dependencies.
- Contains: `backend/app/api/deps.py`, `backend/app/api/v1/router.py`, package exports.
- Key files: `backend/app/api/v1/router.py`, `backend/app/api/deps.py`.
- Current capability: `/api/v1` namespace exists with no product sub-routers mounted.

**`backend/app/db/`:**
- Purpose: SQLAlchemy/Alembic persistence layer.
- Contains: Declarative base, async engine/session lifecycle, migrations, model registry.
- Key files: `backend/app/db/base.py`, `backend/app/db/session.py`, `backend/app/db/migrations/env.py`, `backend/app/db/models/__init__.py`.
- Current capability: Database engine/session and Alembic setup exist; no ORM model modules are implemented.

**`backend/app/schemas/`:**
- Purpose: Pydantic DTOs.
- Contains: `backend/app/schemas/health.py` and package export.
- Key files: `backend/app/schemas/health.py`.

**`backend/app/services/`:**
- Purpose: Future business logic layer.
- Contains: `backend/app/services/__init__.py` only.
- Key files: `backend/app/services/__init__.py`.

**`backend/tests/`:**
- Purpose: Backend smoke and scaffold tests.
- Contains: Pytest fixtures and health/config/middleware tests.
- Key files: `backend/tests/conftest.py`, `backend/tests/test_health.py`.

**`frontend/`:**
- Purpose: React SPA scaffold.
- Contains: Vite/TypeScript/Biome configs, Docker/nginx runtime config, public assets, source tree, scripts.
- Key files: `frontend/package.json`, `frontend/vite.config.ts`, `frontend/tsconfig.paths.json`, `frontend/components.json`, `frontend/Dockerfile`, `frontend/nginx.conf`.

**`frontend/src/app/`:**
- Purpose: App composition layer.
- Contains: Router, providers, route wrappers, error boundary, diagnostics, tests.
- Key files: `frontend/src/app/router.tsx`, `frontend/src/app/providers.tsx`, `frontend/src/app/route-elements.tsx`, `frontend/src/app/app-error-boundary.tsx`, `frontend/src/app/app-diagnostics.tsx`, `frontend/src/app/router.test.tsx`.

**`frontend/src/pages/`:**
- Purpose: Route-level page components.
- Contains: Landing page, live design system page, not-found page.
- Key files: `frontend/src/pages/landing-page.tsx`, `frontend/src/pages/design-system-page.tsx`, `frontend/src/pages/not-found-page.tsx`.
- Current capability: No Parity-Explore product page and no `items-page.tsx` are present.

**`frontend/src/components/`:**
- Purpose: Reusable UI and layout components.
- Contains: `layout`, `ui`, `not-found`.
- Key files: `frontend/src/components/layout/app-shell.tsx`, `frontend/src/components/layout/app-shell-sidebar.tsx`, `frontend/src/components/layout/app-shell-topbar.tsx`, `frontend/src/components/ui/button.tsx`, `frontend/src/components/ui/sidebar.tsx`.

**`frontend/src/api/`:**
- Purpose: Stable frontend adapters over generated SDK calls.
- Contains: `frontend/src/api/items.ts`.
- Key files: `frontend/src/api/items.ts`.
- Current capability: This is scaffold intent. It references item SDK symbols that are not present in `shared/api/generated/sdk.gen.ts`.

**`frontend/src/config/`:**
- Purpose: Runtime config validation for public Vite env.
- Contains: `frontend/src/config/env.ts`.
- Key files: `frontend/src/config/env.ts`.

**`frontend/src/lib/`:**
- Purpose: Shared frontend utilities and cross-cutting services.
- Contains: Query client, logger, class-name helper, keyboard helper, asset URL helper.
- Key files: `frontend/src/lib/query-client.ts`, `frontend/src/lib/logger.ts`, `frontend/src/lib/utils.ts`, `frontend/src/lib/keyboard.ts`, `frontend/src/lib/public-asset-url.ts`.

**`frontend/src/styles/`:**
- Purpose: Tailwind v4 imports, theme tokens, app utility classes, fonts, and shadcn token bridges.
- Contains: `frontend/src/styles/globals.css`.
- Key files: `frontend/src/styles/globals.css`.

**`frontend/public/`:**
- Purpose: Static browser assets served by Vite/nginx.
- Contains: Fonts, icons, brand marks, Lottie animation, web manifest.
- Key files: `frontend/public/site.webmanifest`, `frontend/public/lottie/not-found-mascot.json`, `frontend/public/fonts/*.woff2`, `frontend/public/brand/**`.

**`frontend/scripts/`:**
- Purpose: Frontend-specific tooling.
- Contains: Logo asset generator and Docker dev entrypoint.
- Key files: `frontend/scripts/generate-logo-assets.ts`, `frontend/scripts/docker-dev-entrypoint.sh`.

**`shared/`:**
- Purpose: Bun workspace package for the backend/frontend API contract boundary.
- Contains: `shared/package.json`, `shared/README.md`, `shared/api`.
- Key files: `shared/package.json`, `shared/README.md`.

**`shared/api/`:**
- Purpose: Committed OpenAPI schema and generated TypeScript client.
- Contains: `shared/api/openapi.json`, `shared/api/generated/**`.
- Key files: `shared/api/openapi.json`, `shared/api/generated/sdk.gen.ts`, `shared/api/generated/types.gen.ts`, `shared/api/generated/client.gen.ts`.
- Generated: `shared/api/generated/**` is generated and committed.

**`infra/terraform/`:**
- Purpose: GCP infrastructure scaffold.
- Contains: Terraform provider pins, resources, variables, outputs, README, example tfvars.
- Key files: `infra/terraform/main.tf`, `infra/terraform/variables.tf`, `infra/terraform/versions.tf`, `infra/terraform/outputs.tf`, `infra/terraform/README.md`.

**`scripts/`:**
- Purpose: Repo-wide automation helpers.
- Contains: API client generation, project identity initialization, env wrapper.
- Key files: `scripts/gen-api.sh`, `scripts/init-project.sh`, `scripts/with-env.sh`.

**`docs/`:**
- Purpose: Human and agent-facing documentation.
- Contains: Design system, repo rules, troubleshooting, PRD/challenge docs, archive.
- Key files: `docs/DESIGN_SYSTEM.md`, `docs/REPO.md`, `docs/TROUBLESHOOTING.md`, `docs/PRD-PARITY-EXPLORE-1.5.md`.

## Key File Locations

**Entry Points:**
- `frontend/src/main.tsx`: Browser entry, API client config, provider/router mount.
- `frontend/src/app/router.tsx`: Client route tree.
- `backend/app/main.py`: FastAPI app factory and health/readiness endpoints.
- `backend/app/db/migrations/env.py`: Alembic migration environment.
- `Makefile`: Root developer command surface.
- `.github/workflows/ci.yml`: CI gate and image build.
- `.github/workflows/deploy.yml`: Cloud Run deploy flow.
- `infra/terraform/main.tf`: Cloud infrastructure resource graph.

**Configuration:**
- `package.json`: Root Bun workspace and engine constraint.
- `frontend/package.json`: Frontend scripts/dependencies.
- `frontend/vite.config.ts`: Vite, React, Tailwind, test, dev proxy, build splitting.
- `frontend/tsconfig.paths.json`: `@/*` and `@shared/*` aliases.
- `frontend/tsconfig.app.json`: Strict TypeScript app config.
- `frontend/biome.json`: Frontend formatter/linter config.
- `frontend/components.json`: shadcn component configuration and aliases.
- `backend/pyproject.toml`: Python dependencies and Ruff/Pytest config.
- `backend/pyrightconfig.json`: Backend typecheck config.
- `backend/alembic.ini`: Alembic CLI config.
- `infra/terraform/versions.tf`: Terraform backend and provider pins.
- `infra/terraform/variables.tf`: Terraform input variables.
- `.env`: Present, secret-shaped, never read or quote.
- `.env.example`: Present, secret-shaped example file, never read or quote.

**Core Logic:**
- `frontend/src/app/providers.tsx`: Global React providers.
- `frontend/src/app/route-elements.tsx`: Root/app-shell wrappers and route error boundary.
- `frontend/src/pages/design-system-page.tsx`: Live UI reference surface.
- `frontend/src/components/layout/app-shell.tsx`: Workspace layout.
- `frontend/src/styles/globals.css`: Design tokens and utility classes.
- `backend/app/config.py`: Backend settings and safety validation.
- `backend/app/db/session.py`: Engine/session lifecycle and transaction boundary.
- `backend/app/middleware.py`: Request id/access logging middleware.
- `backend/app/logging.py`: Structlog setup.
- `shared/api/openapi.json`: API contract source committed for frontend.
- `scripts/gen-api.sh`: API contract generation workflow.

**Testing:**
- `backend/tests/conftest.py`: In-process FastAPI app fixture with migrated aiosqlite DB.
- `backend/tests/test_health.py`: Health, readiness, request id, CORS, config, OpenAPI tests.
- `frontend/src/app/router.test.tsx`: Router smoke tests for landing, design system, not-found.
- `frontend/src/test/setup.ts`: Vitest DOM matcher and observer stubs.

**Generated and Committed:**
- `shared/api/openapi.json`: Generated from FastAPI by `scripts/gen-api.sh`; committed.
- `shared/api/generated/**`: Generated by `@hey-api/openapi-ts`; committed.
- `frontend/public/brand/**`: Generated logo assets from `frontend/scripts/generate-logo-assets.ts`; committed.
- `frontend/public/icons/**`: Generated/static icon assets; committed.

## Naming Conventions

**Files:**
- Frontend route pages use kebab-case with `-page.tsx`: `frontend/src/pages/design-system-page.tsx`, `frontend/src/pages/not-found-page.tsx`.
- Frontend app-layer files use kebab-case: `frontend/src/app/app-error-boundary.tsx`, `frontend/src/app/route-elements.tsx`.
- Frontend component primitives use lowercase/kebab-case files: `frontend/src/components/ui/theme-toggle.tsx`, `frontend/src/components/ui/topbar-search.tsx`.
- Frontend tests use `.test.tsx`: `frontend/src/app/router.test.tsx`.
- Backend Python modules use snake_case: `backend/app/db/session.py`, `backend/app/schemas/health.py`.
- Backend tests use `test_*.py`: `backend/tests/test_health.py`.
- Generated TypeScript files use `.gen.ts`: `shared/api/generated/sdk.gen.ts`, `shared/api/generated/types.gen.ts`.

**Directories:**
- Frontend directories are concern-based: `frontend/src/app`, `frontend/src/pages`, `frontend/src/components`, `frontend/src/api`, `frontend/src/lib`, `frontend/src/config`.
- Backend directories are layer-based: `backend/app/api`, `backend/app/services`, `backend/app/schemas`, `backend/app/db`.
- Infrastructure directories are provider/tool-based: `infra/terraform`, `.github/workflows`, `scripts`.

**Imports and Aliases:**
- Use `@/*` for frontend source imports, backed by `frontend/tsconfig.paths.json`.
- Use `@shared/*` for shared API contract imports, backed by `frontend/tsconfig.paths.json`.
- Use absolute backend app imports such as `from app.config import Settings`.
- Keep generated SDK imports out of pages; import stable adapters from `frontend/src/api`.

## Where to Add New Code

**New Parity-Explore Feature:**
- Backend router: `backend/app/api/v1/<feature>.py`
- Backend service: `backend/app/services/<feature>.py`
- Backend schemas: `backend/app/schemas/<feature>.py`
- Backend model: `backend/app/db/models/<feature>.py`
- Backend model export: `backend/app/db/models/__init__.py`
- Backend router mount: `backend/app/api/v1/router.py`
- Backend tests: `backend/tests/test_<feature>.py`
- Migration files: `backend/app/db/migrations/versions`
- API sync: `scripts/gen-api.sh`, `shared/api/openapi.json`, `shared/api/generated/**`
- Frontend adapter: `frontend/src/api/<feature>.ts`
- Frontend page: `frontend/src/pages/<feature>-page.tsx`
- Frontend route: `frontend/src/app/router.tsx`
- Frontend shell metadata: `frontend/src/components/layout/app-shell-topbar.tsx`
- Frontend tests: colocate route/page smoke tests near the app layer, following `frontend/src/app/router.test.tsx`.

**New Frontend Component/Module:**
- UI primitive: `frontend/src/components/ui/<component>.tsx`
- Layout-specific composition: `frontend/src/components/layout/<component>.tsx`
- Page-specific helper: keep inside the page file until reused; then extract to `frontend/src/components/<domain>/<component>.tsx`.
- Shared utility: `frontend/src/lib/<utility>.ts`
- Hook: `frontend/src/hooks/<hook>.ts`
- Styling tokens/utilities: `frontend/src/styles/globals.css`, with design intent mirrored in `docs/DESIGN_SYSTEM.md` when it is a system rule.

**New Backend Endpoint:**
- Router: `backend/app/api/v1/<resource>.py`
- DTOs: `backend/app/schemas/<resource>.py`
- Service logic: `backend/app/services/<resource>.py`
- Session dependency: import `DbSession` from `backend/app/api/deps.py`.
- Mount point: include the router from `backend/app/api/v1/router.py`.
- Regenerate client after changing API shape: `make gen-api`.

**New Backend Persistence Code:**
- ORM model: `backend/app/db/models/<resource>.py`
- Metadata registration: `backend/app/db/models/__init__.py`
- Migration generation: `make migration MSG="add <resource>"`
- Migration review/apply: `backend/app/db/migrations/versions`, then `make migrate`.

**New Shared API Surface:**
- Source of truth: backend FastAPI route/schema code under `backend/app`.
- Generated contract: run `make gen-api`, which updates `shared/api/openapi.json` and `shared/api/generated/**`.
- Frontend stable imports: wrap generated calls in `frontend/src/api/<resource>.ts`.

**New Infrastructure:**
- GCP resources: `infra/terraform/main.tf`
- Input variables: `infra/terraform/variables.tf`
- Outputs for deploy wiring: `infra/terraform/outputs.tf`
- Provider/version constraints: `infra/terraform/versions.tf`
- Deploy workflow updates: `.github/workflows/deploy.yml`
- Build/image changes: `docker-bake.hcl`, `backend/Dockerfile`, `frontend/Dockerfile`.

**New GSD/Planning Artifacts:**
- Codebase maps: `.planning/codebase`
- Workflow skill changes: `.codex/skills/<skill>/SKILL.md`
- Project docs: `docs`, only when explicitly requested by the workflow/user.

## Scaffold Capability Boundaries

**Implemented frontend routes:**
- `/`: `frontend/src/pages/landing-page.tsx`
- `/design-system`: `frontend/src/pages/design-system-page.tsx` through `AppShellLayout`
- `*`: `frontend/src/pages/not-found-page.tsx`

**Not implemented as product routes:**
- `/app`: Referenced by sidebar metadata in `frontend/src/components/layout/app-shell-sidebar.tsx` and `frontend/src/components/layout/app-shell-topbar.tsx`, but absent from `frontend/src/app/router.tsx`.
- Items page: Referenced by docs, but `frontend/src/pages/items-page.tsx` is not present.

**Implemented backend routes:**
- `/healthz`: `backend/app/main.py`
- `/readyz`: `backend/app/main.py`
- `/api/openapi.json` and `/api/docs` when docs are enabled in `backend/app/main.py`.

**Not implemented as product APIs:**
- `/api/v1/items`: Referenced by `.github/workflows/deploy.yml` CORS smoke test and `frontend/src/api/items.ts`, but no router exists under `backend/app/api/v1`.
- Product data models: `backend/app/db/models/__init__.py` exports no models.
- Product migrations: `backend/app/db/migrations/versions` contains no committed migration files.

## Special Directories

**`shared/api/generated/`:**
- Purpose: Generated TypeScript client, schemas, and runtime helpers.
- Generated: Yes.
- Committed: Yes.
- Rule: Regenerate with `make gen-api`; do not hand-edit.

**`shared/api/generated/client/` and `shared/api/generated/core/`:**
- Purpose: Generated runtime helper trees.
- Generated: Yes.
- Committed: Yes.
- Rule: `scripts/gen-api.sh` marks these trees with `// @ts-nocheck`; public SDK/type surfaces remain under strict TypeScript checks.

**`frontend/public/fonts/`:**
- Purpose: Bundled web fonts for Space Grotesk, Inter, and IBM Plex Mono.
- Generated: No.
- Committed: Yes.

**`frontend/public/brand/` and `frontend/public/icons/`:**
- Purpose: Brand and PWA/favicon assets.
- Generated: Yes, through `frontend/scripts/generate-logo-assets.ts` for logo assets.
- Committed: Yes.

**`backend/app/db/migrations/`:**
- Purpose: Alembic environment and migration template.
- Generated: Partially. `env.py` and `script.py.mako` are scaffold files; future `versions/*.py` files are generated then reviewed.
- Committed: Yes.

**`backend/.venv/`, `backend/.pytest_cache/`, `backend/.ruff_cache/`, `backend/.uv_cache/`:**
- Purpose: Local Python environment and caches.
- Generated: Yes.
- Committed: No.

**`node_modules/`, `frontend/node_modules/`, `shared/node_modules/`:**
- Purpose: Bun/npm dependency installs.
- Generated: Yes.
- Committed: No.

**`.env`, `.env.example`, `infra/terraform/terraform.tfvars.example`:**
- Purpose: Environment and secret-shaped configuration surfaces.
- Generated: `.env` can be generated by `make env` or `scripts/init-project.sh --apply`.
- Committed: `.env` is not committed; examples are present.
- Rule: Note existence only when mapping. Do not quote values.

**`bob_sessions/`:**
- Purpose: Local session scratch/storage directory.
- Generated: Local runtime/tooling data.
- Committed: Directory exists; no mapped source files.

---

*Structure analysis: 2026-05-16*
