# Testing Patterns

**Analysis Date:** 2026-05-16

## Scaffold Scope

The test suite validates scaffold behavior, not Parity-Explore product behavior. Current coverage proves that the FastAPI app factory, health/readiness probes, middleware CORS/request-id behavior, OpenAPI exposure, and core frontend routes render. It does not validate product workflows, domain services, database models, ingestion, search, Bob integrations, or Parity-Explore UI flows.

Treat `backend/tests/test_health.py` and `frontend/src/app/router.test.tsx` as harness examples. New product features need their own unit, integration, and user-facing tests.

## Test Framework

**Runner:**
- Backend: `pytest` from `backend/pyproject.toml`.
- Backend async support: `pytest-asyncio` with `asyncio_mode = "auto"` in `backend/pyproject.toml`.
- Frontend: `vitest` from `frontend/package.json`.
- Frontend DOM environment: `jsdom` through `frontend/vite.config.ts`.
- Config: backend pytest config lives in `backend/pyproject.toml`; frontend Vitest config lives inside `frontend/vite.config.ts`.

**Assertion Library:**
- Backend: plain `pytest` assertions and `pytest.raises` in `backend/tests/test_health.py`.
- Backend HTTP assertions use `httpx.AsyncClient` with `ASGITransport` in `backend/tests/conftest.py` and `backend/tests/test_health.py`.
- Frontend: Vitest `expect` plus Testing Library DOM matchers from `@testing-library/jest-dom/vitest` in `frontend/src/test/setup.ts`.
- Frontend rendering/querying uses `@testing-library/react` in `frontend/src/app/router.test.tsx`.

**Run Commands:**
```bash
make test                  # Run backend and frontend tests from the repo root
make -C backend test       # Run pytest
make -C frontend test      # Run Vitest once
cd frontend && bun run test:watch  # Run Vitest watch mode
make precommit             # Regenerate/check API, format-check, lint, typecheck, and test
make ci                    # Same local CI gate as precommit
```

## Test File Organization

**Location:**
- Backend tests live in `backend/tests/`.
- Backend shared fixtures live in `backend/tests/conftest.py`.
- Frontend tests are co-located under `frontend/src/`; the current test is `frontend/src/app/router.test.tsx`.
- Frontend global setup lives in `frontend/src/test/setup.ts`.

**Naming:**
- Backend files use `test_*.py`: `backend/tests/test_health.py`.
- Frontend test files use `*.test.tsx`: `frontend/src/app/router.test.tsx`.
- Use descriptive test functions and test names. Backend uses function names such as `test_readiness_checks_database`; frontend uses `it("renders the design system page at /design-system", ...)`.

**Structure:**
```text
backend/tests/
├── conftest.py       # app/settings/database/client fixtures
└── test_health.py    # health, readiness, request-id, CORS, settings, OpenAPI smoke tests

frontend/src/
├── app/router.test.tsx
└── test/setup.ts
```

## Test Structure

**Suite Organization:**
```typescript
// frontend/src/app/router.test.tsx
function renderAt(path: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const router = createMemoryRouter(routes, { initialEntries: [path] });

  render(
    <AppProviders queryClient={queryClient}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
}

describe("router", () => {
  it("renders the landing page at /", () => {
    renderAt("/");
    expect(screen.getByRole("heading", { name: /production-grade scaffold/i })).toBeInTheDocument();
  });
});
```

```python
# backend/tests/test_health.py
async def test_liveness(client: AsyncClient) -> None:
    response = await client.get("/healthz")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
```

**Patterns:**
- Exercise backend routes in-process with `httpx.AsyncClient` and `ASGITransport`, not a network server, as shown in `backend/tests/conftest.py`.
- Run the FastAPI lifespan in tests before using the client so database engine setup matches runtime behavior: `app.router.lifespan_context(app)` in `backend/tests/conftest.py`.
- Use role-based and accessible queries in frontend tests: `screen.getByRole` in `frontend/src/app/router.test.tsx`.
- Keep frontend route tests provider-aware by rendering `AppProviders` around `RouterProvider` in `frontend/src/app/router.test.tsx`.
- Instantiate a fresh `QueryClient` for each frontend render helper and disable retries in tests to avoid hidden async retries: `frontend/src/app/router.test.tsx`.

## Mocking

**Framework:** Vitest `vi.mock` for frontend module mocks; pytest fixtures and monkeypatch for backend state/config.

**Patterns:**
```typescript
// frontend/src/app/router.test.tsx
vi.mock("@lottiefiles/dotlottie-react", () => ({
  DotLottieReact: ({ autoplay, loop }: { autoplay?: boolean; loop?: boolean }) => (
    <canvas
      aria-hidden
      data-autoplay={String(autoplay)}
      data-loop={String(loop)}
      data-testid="dotlottie-stub"
      height={200}
      width={280}
    />
  ),
}));
```

```python
# backend/tests/conftest.py
@pytest.fixture
def migrated_database(settings: Settings, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("APP_DATABASE_URL", settings.database_url)
    alembic_cfg = Config("alembic.ini")
    alembic_cfg.attributes["settings"] = settings
    command.upgrade(alembic_cfg, "head")
```

**What to Mock:**
- Mock browser-only or canvas/animation libraries that jsdom cannot render reliably, as done for `@lottiefiles/dotlottie-react` in `frontend/src/app/router.test.tsx`.
- Stub missing DOM observer APIs globally in `frontend/src/test/setup.ts`, including `ResizeObserver`, `IntersectionObserver`, and `window.matchMedia`.
- Use pytest fixtures for environment/config isolation, including `tmp_path` and `monkeypatch` in `backend/tests/conftest.py`.

**What NOT to Mock:**
- Do not mock the FastAPI app factory, middleware, or lifespan for route integration tests. `backend/tests/conftest.py` creates the real app through `create_app`.
- Do not mock the database readiness path in health tests. `backend/tests/conftest.py` migrates an actual temporary `sqlite+aiosqlite` database, while `backend/tests/test_health.py` calls `/readyz`.
- Do not mock router definitions for frontend route tests. `frontend/src/app/router.test.tsx` imports `routes` from `frontend/src/app/router.tsx`.
- Do not edit or mock generated API files under `shared/api/generated/**`; add stable behavior in `frontend/src/api/` and test that adapter or its consumers.

## Fixtures and Factories

**Test Data:**
```python
# backend/tests/conftest.py
@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        environment=Environment.LOCAL,
        database_url=f"sqlite+aiosqlite:///{tmp_path / 'test.db'}",
        log_format=LogFormat.CONSOLE,
        docs_enabled=True,
    )
```

```typescript
// frontend/src/app/router.test.tsx
const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});
const router = createMemoryRouter(routes, { initialEntries: [path] });
```

**Location:**
- Backend fixtures are centralized in `backend/tests/conftest.py`.
- Frontend setup stubs are centralized in `frontend/src/test/setup.ts`.
- Frontend per-test render helpers are local to the test file when they are route-specific, as in `frontend/src/app/router.test.tsx`.
- No reusable product fixtures or factories exist because product features are not implemented.

## Coverage

**Requirements:** No coverage threshold is enforced in `backend/pyproject.toml`, `frontend/vite.config.ts`, `frontend/package.json`, or `Makefile`.

**View Coverage:**
```bash
# Not configured as a first-class repo command.
# Add coverage tooling deliberately before relying on coverage reports.
```

Coverage implications:
- Backend tests cover scaffold endpoints and settings safety only: `backend/tests/test_health.py`.
- Frontend tests cover route rendering smoke checks only: `frontend/src/app/router.test.tsx`.
- No tests cover `frontend/src/api/items.ts`, and current generated OpenAPI artifacts in `shared/api/openapi.json` expose only `/healthz` and `/readyz`.
- No tests cover reusable design-system primitives in `frontend/src/components/ui/`, shell interactions in `frontend/src/components/layout/`, frontend logger redaction in `frontend/src/lib/logger.ts`, or backend transaction behavior in `backend/app/db/session.py`.

## Test Types

**Unit Tests:**
- Current unit-level testing is minimal. `backend/tests/test_health.py` directly validates `Settings` validators with `pytest.raises`.
- Add backend unit tests for service modules under `backend/tests/` when implementing files in `backend/app/services/`.
- Add frontend unit/component tests near components or hooks under `frontend/src/` when implementing reusable UI or behavior in `frontend/src/components/`, `frontend/src/hooks/`, or `frontend/src/lib/`.

**Integration Tests:**
- Backend route integration tests use in-process HTTP against the real FastAPI app and migrated temporary database via `backend/tests/conftest.py`.
- Frontend route integration smoke tests use `createMemoryRouter`, `RouterProvider`, and real route objects from `frontend/src/app/router.tsx`.
- API contract integration is enforced by `make gen-api-check` in `Makefile`, which regenerates `shared/api/openapi.json` and `shared/api/generated/**`, then fails on stale diffs.

**E2E Tests:**
- Not used. There is no Playwright, Cypress, or browser E2E configuration in the current repo.
- For product workflows, add E2E deliberately rather than treating `frontend/src/app/router.test.tsx` as user-journey coverage.

## Common Patterns

**Async Testing:**
```python
# backend/tests/conftest.py
@pytest.fixture
async def client(app: FastAPI) -> AsyncIterator[AsyncClient]:
    async with app.router.lifespan_context(app):
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://testserver") as client:
            yield client
```

Use this pattern for backend endpoint tests that need middleware, lifespan, database engine setup, and real response serialization.

**Error Testing:**
```python
# backend/tests/test_health.py
def test_production_rejects_wildcard_cors() -> None:
    with pytest.raises(ValueError, match="cors_origins"):
        Settings(environment=Environment.PRODUCTION, cors_origins=["*"], docs_enabled=False)
```

Use `pytest.raises(..., match=...)` for backend validation failures so tests assert the failure class and the relevant validation surface.

**Frontend Rendering:**
```typescript
// frontend/src/app/router.test.tsx
renderAt("/this-route-does-not-exist");
expect(screen.getByRole("heading", { level: 1, name: "404" })).toBeInTheDocument();
expect(screen.getByRole("link", { name: /back to home/i })).toHaveAttribute("href", "/");
```

Prefer user-observable DOM queries from Testing Library over implementation details. Use `data-testid` only for deliberate stubs such as `dotlottie-stub` in `frontend/src/app/router.test.tsx`.

**Gate Expectations:**
- Local commit hook `.githooks/pre-commit` runs `make precommit`.
- `make precommit` in `Makefile` runs `gen-api-check`, formatting checks, lint, typechecks, and tests.
- GitHub CI runs `make ci` in `.github/workflows/ci.yml`, then builds images with Docker Buildx.
- Feature work that changes runtime behavior should run the closest service test command plus typecheck, then `make precommit` when feasible.

---

*Testing analysis: 2026-05-16*
