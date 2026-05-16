# Coding Conventions

**Analysis Date:** 2026-05-16

## Scaffold Scope

This repository is a brownfield scaffold for Parity-Explore, not a completed product implementation. Treat the conventions in `frontend/`, `backend/`, `shared/api/`, and `infra/terraform/` as template patterns. Do not infer validated product capability from placeholder or sample-like surfaces such as `frontend/src/pages/landing-page.tsx`, `frontend/src/pages/design-system-page.tsx`, `frontend/src/api/items.ts`, or documentation references to an items demo in `README.md`, `frontend/README.md`, and `docs/REPO.md`.

The currently supported runtime behavior is basic shell/design-system UI, route fallbacks, structured logging, health/readiness endpoints, OpenAPI generation, and deployment scaffolding. Product features for Parity-Explore need new implementation and tests.

## Naming Patterns

**Files:**
- Use kebab-case for frontend feature, page, layout, and utility filenames: `frontend/src/pages/design-system-page.tsx`, `frontend/src/app/app-error-boundary.tsx`, `frontend/src/components/layout/app-shell-sidebar.tsx`, `frontend/src/lib/public-asset-url.ts`.
- Use lower-case grouped frontend directories by concern: `frontend/src/app/`, `frontend/src/pages/`, `frontend/src/components/ui/`, `frontend/src/components/layout/`, `frontend/src/api/`, `frontend/src/lib/`, `frontend/src/hooks/`, `frontend/src/config/`.
- Use snake_case Python modules in backend app and tests: `backend/app/db/session.py`, `backend/app/schemas/health.py`, `backend/tests/test_health.py`.
- Keep generated API code under `shared/api/generated/`; never hand-edit files such as `shared/api/generated/sdk.gen.ts` or `shared/api/generated/types.gen.ts`.

**Functions:**
- Use PascalCase for exported React components: `LandingPage` in `frontend/src/pages/landing-page.tsx`, `AppProviders` in `frontend/src/app/providers.tsx`, `RouteErrorBoundary` in `frontend/src/app/route-elements.tsx`.
- Use camelCase for TypeScript helpers and actions: `renderAt` in `frontend/src/app/router.test.tsx`, `publicAssetUrl` in `frontend/src/lib/public-asset-url.ts`, `extractErrorMessage` in `frontend/src/api/items.ts`.
- Use `use*` for React hooks: `useHtmlDarkClass` in `frontend/src/hooks/use-html-dark-class.ts`.
- Use snake_case for backend functions and pytest tests: `create_app` in `backend/app/main.py`, `get_session` in `backend/app/db/session.py`, `test_liveness` in `backend/tests/test_health.py`.
- Prefix private backend helpers with `_`: `_split_cors` in `backend/app/config.py`, `_normalise_request_id` in `backend/app/middleware.py`, `_engine_options` in `backend/app/db/session.py`.

**Variables:**
- Use camelCase for TypeScript locals and props: `rootElement` in `frontend/src/main.tsx`, `queryClient` in `frontend/src/app/providers.tsx`, `resolvedTheme` in `frontend/src/pages/design-system-page.tsx`.
- Use PascalCase for TypeScript interfaces, classes, and exported prop types: `AppErrorBoundaryState` in `frontend/src/app/app-error-boundary.tsx`, `ApiError` in `frontend/src/api/items.ts`, `TopbarSearchProps` in `frontend/src/components/ui/topbar-search.tsx`.
- Use SCREAMING_SNAKE_CASE for constants that represent fixed values: `REQUEST_ID_HEADER` in `backend/app/middleware.py`, `MAX_REQUEST_ID_LENGTH` in `backend/app/middleware.py`, `NOT_FOUND_LOTTIE_PATH` in `frontend/src/components/not-found/not-found-mascot-lottie.tsx`.
- Use snake_case for Python locals and attributes: `database_url` in `backend/app/config.py`, `duration_ms` in `backend/app/middleware.py`, `target_metadata` in `backend/app/db/migrations/env.py`.

**Types:**
- Prefer exact TypeScript types over `any`. Biome rejects explicit `any` via `frontend/biome.json`; use `unknown`, discriminated unions, generics, and type guards like `isRecord` in `frontend/src/api/items.ts`.
- Use `type` for simple TypeScript aliases and props, and `interface` where component state or object extension is natural: `AppShellProps` in `frontend/src/components/layout/app-shell.tsx`, `AppErrorBoundaryState` in `frontend/src/app/app-error-boundary.tsx`.
- Backend modules use type annotations throughout, plus `from __future__ import annotations` in app and test files such as `backend/app/main.py`, `backend/app/config.py`, and `backend/tests/conftest.py`.

## Code Style

**Formatting:**
- Frontend uses Biome from `frontend/biome.json`.
- Frontend formatting settings: 2-space indent, 100-character line width, LF line endings, double quotes, semicolons, trailing commas, and parentheses around arrow parameters.
- Backend uses Ruff from `backend/pyproject.toml` with 120-character line length and Python 3.13 target.
- Use repo Make targets as the stable entry points: `make fmt`, `make fmt-check`, `make lint`, `make typecheck`, `make test`, and `make precommit` in `Makefile`.

**Linting:**
- Frontend linting is `biome check` via `frontend/package.json` and `frontend/Makefile`.
- Biome rules require type-only imports through `useImportType`, warn on non-null assertions, and reject explicit `any` in `frontend/biome.json`.
- Backend linting is `ruff check app tests` through `backend/Makefile`.
- Ruff selects pycodestyle, pyflakes, import sorting, bugbear, pyupgrade, simplify, ruff-specific, and pep8-naming rules in `backend/pyproject.toml`.
- Backend typechecking is Pyright over `backend/app` and `backend/tests` with Python 3.13 from `backend/pyrightconfig.json`.
- Frontend typechecking is `tsc -b --pretty`, with strict settings in `frontend/tsconfig.app.json`, including `strict`, `noUnusedLocals`, `noUnusedParameters`, `noUncheckedIndexedAccess`, and `exactOptionalPropertyTypes`.

## Import Organization

**Order:**
1. External packages first: React, Radix, TanStack Query, FastAPI, SQLAlchemy, Pydantic, pytest.
2. Blank line.
3. Internal application imports via aliases or package roots: `@/app/router`, `@/lib/logger`, `app.config`, `app.db.session`.
4. Side-effect imports appear intentionally at entry/setup boundaries: `@/styles/globals.css` in `frontend/src/main.tsx`, `@testing-library/jest-dom/vitest` in `frontend/src/test/setup.ts`.

**Path Aliases:**
- Use `@/*` for `frontend/src/*` imports, configured in `frontend/tsconfig.paths.json`.
- Use `@shared/*` for `shared/*` imports, configured in `frontend/tsconfig.paths.json`.
- Use backend package-root imports beginning with `app.`: `app.main` in `backend/tests/conftest.py`, `app.config` in `backend/app/logging.py`, `app.db.session` in `backend/app/api/deps.py`.
- Prefer frontend API adapters in `frontend/src/api/` over direct page imports from `shared/api/generated/`. `frontend/src/api/items.ts` demonstrates the intended adapter boundary, although the current generated API only exposes health endpoints in `shared/api/openapi.json`.

## Error Handling

**Patterns:**
- Validate public frontend env at startup with Zod in `frontend/src/config/env.ts`; invalid `VITE_*` configuration fails early through `envSchema.parse`.
- Throw typed/structured frontend errors at stable boundaries. `frontend/src/api/items.ts` wraps generated SDK failures in `ApiError` and keeps raw error details as `unknown`.
- Normalize unknown route errors through `getRouteErrorMessage` in `frontend/src/app/route-elements.tsx`.
- Capture React render failures with `AppErrorBoundary` in `frontend/src/app/app-error-boundary.tsx` and route them through the shared logger.
- Capture browser-level unhandled errors and promise rejections in `frontend/src/app/app-diagnostics.tsx`.
- Backend settings enforce invalid production states through Pydantic validators in `backend/app/config.py`, including unsafe wildcard CORS and enabled docs in production.
- Backend database sessions use one unit-of-work boundary in `backend/app/db/session.py`: commit after successful request handling, rollback on exceptions, and do not commit inside service functions.
- Backend middleware logs and re-raises unhandled request exceptions in `backend/app/middleware.py` so FastAPI/ASGI error semantics remain intact.

## Logging

**Framework:** `structlog` in backend, a local browser logger in frontend.

**Patterns:**
- Backend logging is centralized in `backend/app/logging.py`; call `get_logger` instead of constructing ad hoc loggers.
- Backend request IDs are contextvar-backed and injected into logs through `backend/app/logging.py` and `backend/app/middleware.py`.
- Backend production-style logs render as JSON with `message` and `severity` fields for Cloud Logging in `backend/app/logging.py`.
- Frontend logging is centralized in `frontend/src/lib/logger.ts`; call `logger.debug`, `logger.info`, `logger.warn`, or `logger.error`.
- Frontend log context must be serializable and redacted by key. `frontend/src/lib/logger.ts` redacts authorization, cookie, password, secret, token, API key, and session-like keys.
- Avoid direct `console.*` in application code except for intentionally local UI affordances, as seen in `frontend/src/components/ui/animated-theme-toggler.tsx`. New cross-cutting diagnostics should use `frontend/src/lib/logger.ts`.
- TanStack Query errors are logged centrally by `frontend/src/lib/query-client.ts`.

## Comments

**When to Comment:**
- Core files start with two `ABOUTME:` lines explaining the file's role, as in `frontend/src/main.tsx`, `frontend/src/lib/logger.ts`, `backend/app/main.py`, and `backend/app/config.py`.
- Use inline comments only for non-obvious integration constraints, runtime contracts, or framework quirks. Examples include Vite proxy/API base URL notes in `frontend/src/main.tsx`, SQLAlchemy in-memory SQLite pooling in `backend/app/db/session.py`, and Cloud Logging field notes in `backend/app/logging.py`.
- Do not remove existing comments unless they are false. Some documentation currently describes an items demo that is not implemented in the current source; downstream work should verify against code before copying those references.

**JSDoc/TSDoc:**
- Use TSDoc for public utility parameters or component prop behavior when it saves a caller from reading the implementation: `frontend/src/lib/public-asset-url.ts`, `frontend/src/components/not-found/not-found-mascot-lottie.tsx`, `frontend/src/components/ui/animated-gradient-background.tsx`.
- Use Python docstrings on functions that define lifecycle or transaction contracts: `create_app`-adjacent lifespan behavior in `backend/app/main.py`, `configure_logging` in `backend/app/logging.py`, and `get_session` in `backend/app/db/session.py`.

## Function Design

**Size:** Keep new code small and layer-specific. Existing long files such as `frontend/src/pages/design-system-page.tsx` and `frontend/src/components/layout/app-shell-sidebar.tsx` are scaffold showcases and shell primitives, not a target shape for product feature pages.

**Parameters:** Prefer explicit object props and typed dependencies:
- React components accept typed props with `children`, `className`, and optional variant props when needed: `AppProvidersProps` in `frontend/src/app/providers.tsx`, `AppShellProps` in `frontend/src/components/layout/app-shell.tsx`, `Button` props in `frontend/src/components/ui/button.tsx`.
- Backend app creation accepts injectable settings for tests: `create_app(settings: Settings | None = None)` in `backend/app/main.py`.
- Backend database dependencies use `Annotated` aliases to keep router signatures terse: `DbSession` in `backend/app/api/deps.py`.

**Return Values:** Prefer typed returns and narrow failure modes:
- Frontend API adapters return domain-friendly promises such as `Promise<Item[]>` in `frontend/src/api/items.ts`.
- Backend endpoints declare response models such as `HealthStatus` in `backend/app/main.py` and `backend/app/schemas/health.py`.
- Backend dependencies that require lifespan state raise `RuntimeError` with direct messages in `backend/app/db/session.py`.

## Module Design

**Exports:** Use named exports for most app modules:
- `routes` and `router` from `frontend/src/app/router.tsx`.
- `Button` and `buttonVariants` from `frontend/src/components/ui/button.tsx`.
- `queryClient` from `frontend/src/lib/query-client.ts`.
- `Settings`, `Environment`, and `LogFormat` from `backend/app/config.py`.

**Barrel Files:** Use barrels only for stable public primitive sets or package-level re-exports:
- `frontend/src/components/ui/sidebar.tsx` re-exports split sidebar primitives from `frontend/src/components/ui/sidebar/`.
- `backend/app/db/__init__.py` re-exports database base/session helpers.
- `backend/app/schemas/__init__.py` re-exports DTOs.
- Avoid creating broad frontend barrels for feature code unless a stable API surface already exists.

**Generated Boundaries:**
- `shared/api/openapi.json` and `shared/api/generated/**` are generated and committed. Regenerate with `make gen-api`, then let `make gen-api-check` enforce freshness.
- `scripts/gen-api.sh` applies `// @ts-nocheck` only to generated vendor runtime helper trees under `shared/api/generated/client/` and `shared/api/generated/core/`; app code and public generated SDK/types remain under strict TypeScript.

**Feature Placement:**
- Put backend routers under `backend/app/api/v1/`, DTOs under `backend/app/schemas/`, services under `backend/app/services/`, ORM models under `backend/app/db/models/`, and migrations under `backend/app/db/migrations/`.
- Put frontend pages under `frontend/src/pages/`, route registration in `frontend/src/app/router.tsx`, shell/provider code in `frontend/src/app/`, stable API adapters in `frontend/src/api/`, and reusable primitives under `frontend/src/components/ui/`.
- Add tests alongside the harnesses already present: backend tests in `backend/tests/`, frontend route/component tests near the code under `frontend/src/**/*.test.tsx`.

---

*Convention analysis: 2026-05-16*
