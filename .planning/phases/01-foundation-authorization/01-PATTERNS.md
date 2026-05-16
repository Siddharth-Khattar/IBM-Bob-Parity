# Phase 1: Foundation & Authorization - Pattern Map

**Mapped:** 2026-05-16
**Files analyzed:** 22 new/modified files
**Analogs found:** 20 / 22

---

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `backend/app/db/models/browser_session.py` | model | CRUD | `backend/app/db/base.py` + health schema | role-match |
| `backend/app/db/models/repository.py` | model | CRUD | `backend/app/db/base.py` | role-match |
| `backend/app/db/models/vcs_connection.py` | model | CRUD | `backend/app/db/base.py` | role-match |
| `backend/app/db/models/source_artifact.py` | model | CRUD | `backend/app/db/base.py` | role-match |
| `backend/app/db/models/__init__.py` | config | - | `backend/app/db/models/__init__.py` | exact |
| `backend/app/db/migrations/versions/<hash>_phase1.py` | migration | - | `backend/app/db/migrations/env.py` | role-match |
| `backend/app/schemas/repository.py` | model | request-response | `backend/app/schemas/health.py` | role-match |
| `backend/app/schemas/scan.py` | model | request-response | `backend/app/schemas/health.py` | role-match |
| `backend/app/schemas/session.py` | model | request-response | `backend/app/schemas/health.py` | role-match |
| `backend/app/schemas/__init__.py` | config | - | `backend/app/schemas/__init__.py` | exact |
| `backend/app/services/session_service.py` | service | CRUD | `backend/app/db/session.py` (transaction contract) | partial |
| `backend/app/services/repo_service.py` | service | request-response | `backend/app/db/session.py` | partial |
| `backend/app/services/scan_service.py` | service | CRUD | `backend/app/db/session.py` | partial |
| `backend/app/api/v1/auth.py` | controller | request-response | `backend/app/main.py` (route handlers) | role-match |
| `backend/app/api/v1/repos.py` | controller | request-response | `backend/app/main.py` (route handlers) | role-match |
| `backend/app/api/v1/scans.py` | controller | request-response | `backend/app/main.py` (route handlers) | role-match |
| `backend/app/api/v1/router.py` | config | - | `backend/app/api/v1/router.py` | exact |
| `backend/app/api/deps.py` | middleware | request-response | `backend/app/api/deps.py` | exact |
| `backend/app/config.py` | config | - | `backend/app/config.py` | exact |
| `backend/app/main.py` | config | - | `backend/app/main.py` | exact |
| `backend/app/vcs/adapter.py` | utility | request-response | no analog - Protocol interface | none |
| `backend/app/vcs/github.py` | service | request-response | no analog - external HTTP adapter | none |
| `backend/app/vcs/gitlab.py` | service | request-response | no analog - external HTTP adapter | none |
| `frontend/src/pages/onboarding-page.tsx` | component | request-response | `frontend/src/pages/landing-page.tsx` | role-match |
| `frontend/src/components/onboarding/repo-url-input.tsx` | component | request-response | `frontend/src/components/ui/input.tsx` + form.tsx | role-match |
| `frontend/src/components/onboarding/source-type-grid.tsx` | component | event-driven | `frontend/src/components/ui/card.tsx` | partial |
| `frontend/src/components/onboarding/scan-history-list.tsx` | component | request-response | `frontend/src/pages/landing-page.tsx` | partial |
| `frontend/src/components/ui/toggle-card.tsx` | component | event-driven | `frontend/src/components/ui/button.tsx` | role-match |
| `frontend/src/api/repos.ts` | utility | request-response | (deleted `frontend/src/api/items.ts` analog) | partial |
| `frontend/src/api/auth.ts` | utility | request-response | (deleted `frontend/src/api/items.ts` analog) | partial |
| `frontend/src/api/scans.ts` | utility | request-response | (deleted `frontend/src/api/items.ts` analog) | partial |
| `frontend/src/app/router.tsx` | config | - | `frontend/src/app/router.tsx` | exact |

---

## Pattern Assignments

### `backend/app/db/models/browser_session.py` (model, CRUD)

**Analog:** `backend/app/db/base.py` (inheritance) + `backend/app/schemas/health.py` (file structure)

**File header pattern** (`backend/app/db/base.py` lines 1-2):
```python
# ABOUTME: <one-line role description>.
# ABOUTME: <one-line detail or constraint>.
```

**Declarative Base import** (`backend/app/db/base.py` lines 1-19):
```python
from __future__ import annotations

from sqlalchemy import MetaData
from sqlalchemy.orm import DeclarativeBase

class Base(DeclarativeBase):
    metadata = MetaData(naming_convention=NAMING_CONVENTION)
```

**Model skeleton with Mapped[] annotations** (pattern from `backend/app/db/base.py` + RESEARCH.md):
```python
from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import DateTime, String, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class BrowserSession(Base):
    __tablename__ = "browser_sessions"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    # All column definitions use Mapped[T] + mapped_column() — never Column() class syntax.
    # nullable=True / nullable=False is explicit on every non-primary column.
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    last_seen_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
```

**NAMING_CONVENTION** is inherited from `Base`; never define it again per-model. All new models extend `from app.db.base import Base`.

---

### `backend/app/db/models/source_artifact.py` (model, CRUD)

**Analog:** `backend/app/db/base.py` (inheritance)

**JSONB column with MutableDict** (RESEARCH.md Pattern 4 - required for mutation tracking):
```python
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.ext.mutable import MutableDict

# MutableDict.as_mutable(JSONB) is mandatory — plain JSONB silently loses in-place dict mutations.
payload: Mapped[dict] = mapped_column(
    MutableDict.as_mutable(JSONB), nullable=False
)
```

**StrEnum for status columns** (`backend/app/config.py` lines 14-17 for StrEnum pattern):
```python
from enum import StrEnum

class FetchStatus(StrEnum):
    OK = "ok"
    PARTIAL = "partial"
    FAILED = "failed"
```

**SHA-256 hash static method** (RESEARCH.md Pattern 4):
```python
import hashlib
import json

@staticmethod
def compute_hash(content: dict) -> str:
    canonical = json.dumps(content, sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(canonical.encode()).hexdigest()
```

---

### `backend/app/db/models/__init__.py` (config)

**Analog:** `backend/app/db/models/__init__.py` (lines 1-4) - exact extension:

```python
# ABOUTME: SQLAlchemy ORM models. Importing this package registers every model with the Declarative metadata.
# ABOUTME: Add new model modules here so Alembic autogenerate sees them.

# Every new model module MUST be re-exported here or Alembic autogenerate will miss the table.
from app.db.models.browser_session import BrowserSession
from app.db.models.repository import Repository
from app.db.models.vcs_connection import VCSConnection
from app.db.models.source_artifact import SourceArtifact

__all__ = ["BrowserSession", "Repository", "VCSConnection", "SourceArtifact"]
```

**Critical:** `backend/app/db/migrations/env.py` line 17 imports `models` (via `from app.db import models`) which triggers this `__init__.py`. If a model is not re-exported here, `alembic revision --autogenerate` produces an empty migration.

---

### `backend/app/schemas/repository.py`, `scan.py`, `session.py` (model, request-response)

**Analog:** `backend/app/schemas/health.py` (lines 1-10)

**DTO structure** (`backend/app/schemas/health.py`):
```python
# ABOUTME: <role description>.
# ABOUTME: <detail>.

from __future__ import annotations

from pydantic import BaseModel


class HealthStatus(BaseModel):
    status: str
```

**Create/Read pair pattern** (standard for this stack):
```python
from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, HttpUrl


class RepositoryCreate(BaseModel):
    url: HttpUrl
    provider: str  # "github" | "gitlab"
    owner: str
    name: str


class RepositoryRead(BaseModel):
    id: uuid.UUID
    url: str
    provider: str
    owner: str
    name: str
    created_at: datetime

    model_config = {"from_attributes": True}
```

`model_config = {"from_attributes": True}` is required on Read DTOs that are populated from ORM instances.

---

### `backend/app/schemas/__init__.py` (config)

**Analog:** `backend/app/schemas/__init__.py` (lines 1-5) - extend the existing pattern:

```python
# ABOUTME: Pydantic v2 request/response DTOs exposed by the HTTP surface.

from app.schemas.health import HealthStatus
from app.schemas.repository import RepositoryCreate, RepositoryRead
from app.schemas.scan import ScanCreate, ScanRead, ArtifactCountsRead
from app.schemas.session import SessionRead

__all__ = ["HealthStatus", "RepositoryCreate", "RepositoryRead", "ScanCreate", "ScanRead", "ArtifactCountsRead", "SessionRead"]
```

---

### `backend/app/services/session_service.py`, `repo_service.py`, `scan_service.py` (service, CRUD)

**Analog:** `backend/app/db/session.py` (transaction contract)

**Transaction contract** (`backend/app/db/session.py` lines 40-58):
```python
async def get_session() -> AsyncIterator[AsyncSession]:
    async with _session_factory() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
```

**Service function rule:** Services receive `AsyncSession` as a parameter and MUST NOT call `session.commit()` themselves. The `get_session` dependency owns the transaction boundary. Services call `session.add()`, `session.flush()`, and read queries — never `session.commit()`.

**Service skeleton pattern:**
```python
from __future__ import annotations

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.db.models.browser_session import BrowserSession
from app.logging import get_logger

_logger = get_logger("app.services.session_service")


async def get_or_create_session(db: AsyncSession, session_id: str | None) -> BrowserSession:
    """Return existing session row or create a fresh one.

    If the cookie ID is present but the row is missing (e.g., after a DB wipe),
    silently bootstrap a new session rather than raising a 401.
    """
    if session_id:
        result = await db.execute(
            select(BrowserSession).where(BrowserSession.id == session_id)
        )
        existing = result.scalar_one_or_none()
        if existing:
            return existing

    session = BrowserSession()
    db.add(session)
    await db.flush()  # flush to get the auto-generated id; do NOT commit here
    return session
```

**Logging pattern** (`backend/app/logging.py` line 101): use `get_logger("app.services.<module_name>")` as module-level logger.

---

### `backend/app/api/v1/auth.py`, `repos.py`, `scans.py` (controller, request-response)

**Analog:** `backend/app/main.py` (route handlers, lines 61-82)

**Router declaration** (`backend/app/api/v1/router.py` lines 1-7):
```python
# ABOUTME: <role>.
# ABOUTME: <detail>.

from __future__ import annotations

from fastapi import APIRouter

router = APIRouter(prefix="/auth", tags=["auth"])
```

**Endpoint pattern** (`backend/app/main.py` lines 61-82):
```python
@router.get(
    "/path",
    response_model=ResponseSchema,
    operation_id="camelCaseOperationId",
)
async def handler_name(
    db: DbSession,       # from app.api.deps import DbSession
    # other dependencies as Annotated types
) -> ResponseSchema:
    result = await service_function(db, ...)
    return ResponseSchema.model_validate(result)
```

**DbSession dependency** (`backend/app/api/deps.py` lines 1-12):
```python
from typing import Annotated
from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.session import get_session

DbSession = Annotated[AsyncSession, Depends(get_session, scope="function")]
```

**BrowserSession dependency** (extend `backend/app/api/deps.py`):
```python
from fastapi import Cookie, Depends
from app.db.models.browser_session import BrowserSession
from app.services.session_service import get_or_create_session

async def get_browser_session(
    session_id: str | None = Cookie(default=None, alias="parity_session"),
    db: DbSession = Depends(),
) -> BrowserSession:
    return await get_or_create_session(db, session_id)

BrowserSessionDep = Annotated[BrowserSession, Depends(get_browser_session)]
```

**Cookie set pattern for OAuth callback** (RESEARCH.md Code Examples):
```python
from fastapi.responses import RedirectResponse

response = RedirectResponse(url=redirect_after, status_code=302)
response.set_cookie(
    key="parity_session",
    value=str(session.id),
    httponly=True,
    samesite="lax",
    secure=settings.environment != "local",
    max_age=60 * 60 * 24 * 30,  # 30 days
    path="/",
)
return response
```

---

### `backend/app/api/v1/router.py` (config)

**Analog:** `backend/app/api/v1/router.py` (lines 1-7) - extend to mount sub-routers:

```python
# ABOUTME: Aggregates every v1 sub-router behind a single APIRouter mounted at /api/v1.

from __future__ import annotations

from fastapi import APIRouter

from app.api.v1 import auth, repos, scans

api_router = APIRouter(prefix="/v1")
api_router.include_router(auth.router)
api_router.include_router(repos.router)
api_router.include_router(scans.router)
```

---

### `backend/app/config.py` (config)

**Analog:** `backend/app/config.py` (lines 1-103) - extend existing `Settings` class only:

**New fields to add** (lines 25-69 pattern — add after existing `docs_enabled` field):
```python
# OAuth credentials — APP_* prefix inherited from model_config
github_client_id: str = Field(default="", description="GitHub OAuth App client ID.")
github_client_secret: str = Field(default="", description="GitHub OAuth App client secret.")
gitlab_client_id: str = Field(default="", description="GitLab OAuth App client ID.")
gitlab_client_secret: str = Field(default="", description="GitLab OAuth App client secret.")
session_secret_key: str = Field(
    default="dev-insecure-secret-change-in-prod",
    description="Secret key for Starlette SessionMiddleware cookie signing.",
)
```

**Existing validator pattern** (`backend/app/config.py` lines 71-93) — add a production validator:
```python
@model_validator(mode="after")
def _reject_unsafe_session_secret(self) -> Self:
    if self.environment is Environment.PRODUCTION and self.session_secret_key.startswith("dev-"):
        raise ValueError("session_secret_key must be changed from the dev default in production.")
    return self
```

**`get_settings()` pattern** (`backend/app/config.py` lines 101-103):
```python
@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
```
Always call `get_settings()` in module scope or inject as a dependency — never construct `Settings()` directly in handler code.

---

### `backend/app/main.py` (config)

**Analog:** `backend/app/main.py` (lines 1-83) - add `SessionMiddleware` before `CORSMiddleware`:

**Middleware order** (`backend/app/main.py` lines 46-55 — insert before CORS):
```python
# SessionMiddleware MUST be registered before CORSMiddleware.
# Starlette applies middleware in LIFO order; registering first means it runs last (outermost layer).
# Authlib's request.session requires SessionMiddleware to be active on the request before OAuth callbacks.
from starlette.middleware.sessions import SessionMiddleware

app.add_middleware(SessionMiddleware, secret_key=resolved.session_secret_key, https_only=resolved.environment != "local")
app.add_middleware(RequestContextMiddleware)
if resolved.cors_origins:
    app.add_middleware(CORSMiddleware, ...)
```

---

### `backend/app/vcs/adapter.py` (utility, request-response)

**No close analog** — this is a new Python `Protocol` interface. Use RESEARCH.md Pattern 1 directly. Key conventions to match:

- `from __future__ import annotations` at top
- `from typing import Protocol` (not ABC)
- All methods are `async def` and accept only primitive types
- `StrEnum` for `SourceType` (same pattern as `Environment` in `backend/app/config.py` lines 14-17)
- `@dataclass` for `ArtifactPayload` (data transfer, not ORM)
- ABOUTME header lines mandatory

---

### `backend/app/vcs/github.py`, `gitlab.py` (service, request-response)

**No close analog** — external HTTP adapter is new. Conventions to follow:

- `from __future__ import annotations` at top
- Module-level `_logger = get_logger("app.vcs.github")`
- `httpx.AsyncClient` via async context manager (`async with httpx.AsyncClient() as client:`)
- Bot filter as module-level `frozenset` constant named `_BOT_AUTHOR_LOGINS`
- Private helpers prefixed with `_` (e.g., `_is_bot_pr`, `_build_headers`)
- `SCREAMING_SNAKE_CASE` for constants: `_GITHUB_API_BASE = "https://api.github.com"`

---

### `frontend/src/pages/onboarding-page.tsx` (component, request-response)

**Analog:** `frontend/src/pages/landing-page.tsx` (lines 1-29)

**Page file header** (`frontend/src/pages/landing-page.tsx` lines 1-2):
```typescript
// ABOUTME: <one-line role description>.
// ABOUTME: <one-line detail>.
```

**Page scaffold** (`frontend/src/pages/landing-page.tsx` lines 7-29):
```typescript
export function OnboardingPage() {
  return (
    <main className="grid min-h-svh place-items-center px-6 py-20" id="main-content">
      <section className="w-full max-w-2xl space-y-8">
        {/* page content */}
      </section>
    </main>
  );
}
```

**Named export, PascalCase, matches filename** — `OnboardingPage` in `onboarding-page.tsx`.

**TanStack Query probe pattern** (RESEARCH.md Pattern 7 + `frontend/src/lib/query-client.ts` lines 1-32):
```typescript
import { useQuery } from "@tanstack/react-query";

// enabled: false until URL passes local schema validation — fires probe only once, not on a timer
const { data: probeResult, isFetching: isProbing } = useQuery({
  queryKey: ["repo-probe", watchedUrl],
  queryFn: () => probeRepository(watchedUrl),
  enabled: isUrlValid && hasSubmitted,
  retry: false,
  staleTime: 30_000,
});
```

---

### `frontend/src/components/onboarding/repo-url-input.tsx` (component, request-response)

**Analog:** `frontend/src/components/ui/form.tsx` (lines 1-154) + `frontend/src/components/ui/input.tsx` (lines 1-22)

**React Hook Form integration** (`frontend/src/components/ui/form.tsx` lines 1-15):
```typescript
import {
  Controller,
  type ControllerProps,
  type FieldPath,
  type FieldValues,
  FormProvider,
  useFormContext,
  useFormState,
} from "react-hook-form";
```

**Zod schema + resolver pattern** (RESEARCH.md Pattern 7):
```typescript
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useForm } from "react-hook-form";

const repoUrlSchema = z.object({
  url: z
    .string()
    .url("Enter a valid URL")
    .refine(
      (v) => /^https?:\/\/(github\.com|gitlab\.com)\//.test(v),
      "Only github.com and gitlab.com repositories are supported",
    ),
});

type RepoUrlFormValues = z.infer<typeof repoUrlSchema>;

// useForm with zodResolver — type-safe validation
const form = useForm<RepoUrlFormValues>({
  resolver: zodResolver(repoUrlSchema),
  defaultValues: { url: "" },
});
```

**FormField + FormMessage** (`frontend/src/components/ui/form.tsx` lines 27-152):
```typescript
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";

<Form {...form}>
  <FormField
    control={form.control}
    name="url"
    render={({ field }) => (
      <FormItem>
        <FormControl>
          <Input placeholder="https://github.com/owner/repo" {...field} />
        </FormControl>
        <FormMessage />
      </FormItem>
    )}
  />
</Form>
```

**cn() for conditional classes** (`frontend/src/lib/utils.ts` line 6): always use `cn()` from `@/lib/utils` for merging Tailwind classes.

---

### `frontend/src/components/ui/toggle-card.tsx` (component, event-driven)

**Analog:** `frontend/src/components/ui/button.tsx` (lines 1-62) + `frontend/src/components/ui/card.tsx` (lines 1-76)

**shadcn primitive pattern** (`frontend/src/components/ui/button.tsx` lines 1-62):
```typescript
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "@/lib/utils";

// cva for variant management (not plain conditional strings)
const toggleCardVariants = cva(
  "relative flex flex-col items-start gap-3 rounded-xl border p-4 transition-all cursor-pointer",
  {
    variants: {
      selected: {
        true: "border-primary bg-primary/5 shadow-sm",
        false: "border-border bg-card hover:border-primary/50",
      },
    },
    defaultVariants: { selected: false },
  },
);

// data-slot attribute on root element (matches all existing shadcn components)
function ToggleCard({ className, selected, ...props }: React.ComponentProps<"div"> & VariantProps<typeof toggleCardVariants>) {
  return (
    <div
      data-slot="toggle-card"
      data-selected={selected}
      className={cn(toggleCardVariants({ selected, className }))}
      {...props}
    />
  );
}

export { ToggleCard, toggleCardVariants };
```

**Card primitives** (`frontend/src/components/ui/card.tsx` lines 1-76): use `Card`, `CardContent`, `CardHeader`, `CardTitle` as composition building blocks inside `ToggleCard` if needed.

---

### `frontend/src/api/repos.ts`, `auth.ts`, `scans.ts` (utility, request-response)

**Analog:** `frontend/src/api/items.ts` (file was deleted from the scaffold; pattern is described in RESEARCH.md and CONTEXT.md)

The adapter pattern per CLAUDE.md and CONTEXT.md:
- Wrap generated SDK calls (from `shared/api/generated/sdk.gen.ts`) in stable domain-friendly adapters
- Return typed promises (e.g., `Promise<RepositoryRead>`)
- Throw typed errors at the adapter boundary, never let raw SDK errors bubble

**Adapter file structure** (based on CONTEXT.md `frontend/src/api/` conventions):
```typescript
// ABOUTME: API adapter for repository onboarding endpoints.
// ABOUTME: Wraps generated SDK calls and returns stable domain types.
import type { RepositoryRead, ProbeResult } from "@shared/api/generated/types.gen";
import { client } from "@shared/api/generated/sdk.gen";
import { logger } from "@/lib/logger";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly detail: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function probeRepository(url: string): Promise<ProbeResult> {
  try {
    const result = await client.probeRepository({ body: { url } });
    return result.data;
  } catch (error: unknown) {
    logger.error("probeRepository failed", error, { url });
    throw new ApiError("Failed to probe repository", extractStatusCode(error), error);
  }
}
```

**Import paths:** use `@/` for `frontend/src/*` and `@shared/` for `shared/*` — never relative paths crossing package boundaries.

---

### `frontend/src/app/router.tsx` (config)

**Analog:** `frontend/src/app/router.tsx` (lines 1-26) - extend to add onboarding route:

```typescript
import { OnboardingPage } from "@/pages/onboarding-page";

export const routes = [
  {
    path: "/",
    element: <RootLayout />,
    errorElement: <RouteErrorBoundary />,
    children: [
      { index: true, element: <OnboardingPage /> },  // replace LandingPage with OnboardingPage
      {
        element: <AppShellLayout />,
        children: [{ path: "design-system", element: <DesignSystemPage /> }],
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
] satisfies RouteObject[];
```

---

## Shared Patterns

### Transaction Boundary (backend services)
**Source:** `backend/app/db/session.py` lines 40-58
**Apply to:** All service files (`session_service.py`, `repo_service.py`, `scan_service.py`)

The `get_session` dependency owns commit/rollback. Services call `session.add()` and `session.flush()` only. Never `session.commit()` inside a service function.

```python
# In service functions — flush to get IDs, never commit:
db.add(new_model)
await db.flush()  # makes id available; commit happens in get_session on request success
return new_model
```

### Structured Logging (backend)
**Source:** `backend/app/logging.py` line 101
**Apply to:** All new backend modules

```python
from app.logging import get_logger
_logger = get_logger("app.<module_path>")

# Usage:
_logger.info("event_name", key=value, other_key=other_value)
_logger.exception("event_name", key=value)  # includes stack trace
```

### Module-level `from __future__ import annotations` (backend)
**Source:** `backend/app/main.py` line 1, `backend/app/config.py` line 1, `backend/app/db/session.py` line 1
**Apply to:** All new backend Python files

Every backend module starts with `from __future__ import annotations`. This is a project-wide convention.

### ABOUTME header comments
**Source:** All core files in both frontend and backend
**Apply to:** All new core files (models, services, routers, adapters, pages, API adapters)

Backend (Python):
```python
# ABOUTME: <one-sentence role description>.
# ABOUTME: <one-sentence constraint or detail>.
```

Frontend (TypeScript):
```typescript
// ABOUTME: <one-sentence role description>.
// ABOUTME: <one-sentence constraint or detail>.
```

### `cn()` for Tailwind classes (frontend)
**Source:** `frontend/src/lib/utils.ts` line 6
**Apply to:** All new frontend components

```typescript
import { cn } from "@/lib/utils";
// Always cn() for conditional/merged classes — never string concatenation or template literals
className={cn("base-classes", { "conditional-class": condition }, className)}
```

### Zod + React Hook Form validation (frontend)
**Source:** `frontend/src/components/ui/form.tsx` lines 1-154, `frontend/src/config/env.ts` lines 1-22
**Apply to:** `repo-url-input.tsx`, `source-type-grid.tsx` (any form with user input)

```typescript
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useForm } from "react-hook-form";

const schema = z.object({ /* fields */ });
type FormValues = z.infer<typeof schema>;

const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { /* ... */ } });
```

### Frontend logger
**Source:** `frontend/src/lib/logger.ts` lines 64-69
**Apply to:** All new frontend files with error handling or diagnostic logging

```typescript
import { logger } from "@/lib/logger";
logger.info("event description", { contextKey: contextValue });
logger.error("event description", error, { contextKey: contextValue });
```
Keys matching `authorization|cookie|password|secret|token|api[-_]?key|session` are auto-redacted.

### `data-slot` attribute on root elements (frontend components)
**Source:** `frontend/src/components/ui/button.tsx` line 48, `frontend/src/components/ui/input.tsx` line 8, `frontend/src/components/ui/card.tsx` line 9
**Apply to:** All new shadcn-style primitives (`toggle-card.tsx`)

```typescript
// Every component root element gets data-slot="<component-name>" for debugging and targeting.
<div data-slot="toggle-card" ... />
```

---

## No Analog Found

| File | Role | Data Flow | Reason |
|---|---|---|---|
| `backend/app/vcs/adapter.py` | utility | request-response | No Protocol-based interfaces exist in the codebase yet. Use RESEARCH.md Pattern 1 directly. |
| `backend/app/vcs/github.py` | service | request-response | No external HTTP adapter services exist yet. Compose from `httpx` + project logging conventions. |
| `backend/app/vcs/gitlab.py` | service | request-response | Same as github.py — mirror its structure with GitLab-specific API paths and scopes. |

---

## Metadata

**Analog search scope:** `backend/app/`, `frontend/src/`
**Files scanned:** 24 files read directly
**Key constraint reinforced:** `SessionMiddleware` must be added before `CORSMiddleware` in `create_app` (LIFO middleware order in Starlette). See `backend/app/main.py` lines 46-55 for the insertion point.
**Pattern extraction date:** 2026-05-16
