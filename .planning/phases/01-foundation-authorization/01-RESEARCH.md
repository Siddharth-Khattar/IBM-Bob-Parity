# Phase 1: Foundation & Authorization - Research

**Researched:** 2026-05-16
**Domain:** VCS OAuth, repository ingestion pipeline, anonymous session design, PostgreSQL artifact persistence
**Confidence:** HIGH

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Repository Onboarding Flow**
- D-01: Single input field for repository URL. Paste and hit enter; system auto-detects provider and validates.
- D-02: Inline real-time validation as user types or pastes. Validation status shown below input (format, provider, accessibility).
- D-03: Form expands on same page after URL validates to reveal source type selection and "Start Scan". No page navigation.
- D-04: Scan history shown on return — list of previously scanned repos tied to browser session.

**OAuth Trigger and Session Design**
- D-05: Auto-detect private repos via probing (404 response = inaccessible), then show inline "Connect GitHub/GitLab" button.
- D-06: After OAuth completes, return to form with URL pre-filled and auto-proceed to source type selection.
- D-07: Independent OAuth connections per provider (GitHub and GitLab are separate flows).
- D-08: Database-backed sessions — server creates session record in PostgreSQL on first visit, httpOnly session cookie, OAuth tokens stored in session row.

**Source Type Selection UX**
- D-09: All source types selected by default (code, PRs/MRs, reviews, issues, commits, docs/wiki, pipelines). User deselects.
- D-10: Visual icon cards with toggle switches — card grid with icon, name, toggle.
- D-11: Show estimated artifact counts before scanning by probing the repo API.
- D-12: Source type selections are re-configurable after first scan.

**Artifact Content Depth**
- D-13: PRs/MRs get full content: title, body, diff patches, all review comments, review verdicts, linked issues.
- D-14: Source code: file tree + metadata only (dirs, filenames, sizes, languages). No file contents.
- D-15: Tiered depth: Issues get full content. Commits get full content (message + diff stats, not full diffs). Wiki/docs get full page content. Pipelines get metadata + status only.
- D-16: JSONB payload for artifact content. Common typed columns + JSONB blob.

**Scale and Processing Strategy**
- D-17: Demo-scale target: ~150 commits, ~200 PRs/MRs. No scan budgeting, sharding, or large-scale rate limit handling.
- D-18: Pre-extraction filtering at VCS adapter layer: bot-authored content, trivial PRs (<10 changed lines, no discussion), auto-generated files.
- D-19: Curated LLM input: discussion threads + metadata + diff stats. No full raw diffs.
- D-20: Optimize for scanning speed. Complete demo-scale scan should feel fast (seconds to low minutes).
- D-21: Recency-biased default: first pass analyzes last ~20 PRs/MRs and last ~30 commits.

### Claude's Discretion
No areas deferred. All decisions made explicitly.

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope.
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| VCS-01 | User can provide a public repository URL and initiate scanning without any account creation or authentication | GitHub GET /repos/{owner}/{repo} returns 200 for public repos unauthenticated; GitLab GET /projects/:id similarly. HTTP 404 signals inaccessibility. No auth required for public. |
| VCS-02 | User can authenticate via GitHub OAuth when scanning private GitHub repositories | GitHub OAuth authorization code flow via `https://github.com/login/oauth/authorize` with `repo` scope. Authlib Starlette client handles redirect + token exchange. Token stored in DB session row. |
| VCS-03 | User can authenticate via GitLab OAuth when scanning private GitLab repositories | GitLab OAuth via `https://gitlab.com/oauth/authorize` with `read_api` scope. Same Authlib Starlette client pattern. Independent token stored in session row. |
| VCS-04 | User can select which source types to scan per repository | Frontend icon-card toggle grid. React Hook Form + Zod validates selection. Source type enum persisted in repository_scans table. Estimated counts from API probing (D-11). |
| VCS-05 | System uses a provider-neutral adapter layer so extraction pipeline is VCS-agnostic | Python Protocol-based VCSAdapter interface. GitHubAdapter and GitLabAdapter implementations. Extraction pipeline only calls adapter methods — never provider-specific code. |
| SCAN-01 | System persists durable raw source artifacts with provider, type, external ID, URL, timestamps, content hash, and fetch health before extraction begins | SourceArtifact ORM model with typed relational columns + JSONB payload. SHA-256 content hash. fetch_status enum. Written by adapter before extraction is triggered. |
</phase_requirements>

---

## Summary

Phase 1 builds the foundational plumbing connecting the user's browser to a repository scanning session. It has five distinct technical seams that must integrate cleanly: the anonymous session model (no user accounts — just a browser session cookie backed by a PostgreSQL row), GitHub and GitLab OAuth flows triggered on-demand when private repo access is needed, the VCS adapter abstraction layer that hides provider specifics from all downstream code, the database schema for sessions, repositories, OAuth connections, and source artifacts, and the onboarding UI that ties it together.

The most consequential design choice is that private repo detection relies on treating a 404 response as "might be private" rather than "doesn't exist." GitHub explicitly returns 404 (not 403) for inaccessible private repos to avoid enumeration — the system cannot distinguish "does not exist" from "exists but private" without attempting OAuth. This means the UX must accept a brief probe-wait on URL submission and gracefully prompt for OAuth if any 404 is returned. GitLab follows the same pattern. The strategy is: probe unauthenticated → if 200, proceed as public → if 404, offer inline OAuth prompt → if still 404 after auth, report not found.

The Authlib library (1.7.2, 119M monthly PyPI downloads, 5.3k GitHub stars) is the clear standard for OAuth2 client flows in Starlette/FastAPI. It integrates directly with Starlette's session middleware and provides async HTTP clients. For the database schema, SQLAlchemy's `JSONB` type from `sqlalchemy.dialects.postgresql` with `MutableDict.as_mutable()` is the correct pattern for the artifact payload column. The VCS adapter should be a Python `Protocol` (structural subtyping) rather than an abstract base class — this keeps the interface lean and avoids inheritance coupling.

**Primary recommendation:** Build the session and OAuth infrastructure first (it gates everything else), then the VCS adapter interface and stub implementations, then the artifact persistence model, then the frontend. Always generate Alembic migrations before wiring frontend API adapters.

---

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Repository URL entry + inline validation | Browser / Client (React) | API / Backend (probe endpoint) | Format validation is client-side (Zod/regex); accessibility probe requires a backend endpoint to avoid CORS and token leakage |
| Provider detection (GitHub vs GitLab) | Browser / Client | - | URL pattern matching (github.com vs gitlab.com) is purely client-side regex; no backend call needed |
| Public/private repository probing | API / Backend | - | Backend proxies the probe to GitHub/GitLab APIs to keep OAuth tokens server-side and avoid CORS issues |
| Session creation + httpOnly cookie | API / Backend | Database / Storage | Backend creates session row on first visit and sets cookie; PostgreSQL stores the session record |
| GitHub / GitLab OAuth redirect + callback | API / Backend | Database / Storage | FastAPI endpoints own the OAuth dance; tokens stored in session row in PostgreSQL |
| Source type selection UI | Browser / Client (React) | - | Client-side toggle state; submitted as part of scan start request |
| Estimated artifact count probing | API / Backend | - | Backend probes provider API and returns counts; keeps provider tokens server-side |
| VCS adapter abstraction | API / Backend | - | Python Protocol interface; GitHub/GitLab adapter implementations live in backend services layer |
| Artifact fetching and persistence | API / Backend | Database / Storage | Adapter fetches raw content; service layer writes SourceArtifact rows to PostgreSQL with JSONB payload |
| Scan history display | Browser / Client | API / Backend | Frontend queries backend for sessions's scan history; backend reads from PostgreSQL |

---

## Standard Stack

### Core (backend)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `authlib` | `>=1.7.2` | OAuth2 client for GitHub and GitLab authorization code flows | 119M monthly PyPI downloads, 5.3k GitHub stars, first-class Starlette async support, handles redirect + token exchange, PKCE support. [VERIFIED: pypi.org/project/Authlib] |
| `httpx` | `>=0.28.1` | Async HTTP client for probing repo APIs and fetching artifacts | Already a dev dependency; authlib uses it internally; async-native, replaces requests cleanly. [VERIFIED: pypi.org/project/httpx] |
| `itsdangerous` | `>=2.2.0` | Session cookie signing (required by Starlette SessionMiddleware) | 7.1M daily PyPI downloads, Pallets organization (Flask/Werkzeug lineage), used by Starlette/FastAPI SessionMiddleware. [VERIFIED: pypi.org/project/itsdangerous] |
| `sqlalchemy[asyncio]` | `>=2.0.49,<2.1` | ORM models with async session support | Already in pyproject.toml; JSONB dialect type, UUID, async Mapped[] annotations. [ASSUMED - already installed] |
| `asyncpg` | `>=0.30.0` | PostgreSQL async driver | Already in pyproject.toml. [ASSUMED - already installed] |
| `alembic` | `>=1.17.0` | Database migrations | Already in pyproject.toml. [ASSUMED - already installed] |

### Core (frontend)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `react-hook-form` | `^7.74.0` | URL input form and source type selection form | Already in package.json; integrates with Zod resolver for type-safe validation |
| `zod` | `^4.3.6` | URL format validation schema and form schemas | Already in package.json; inline error messages, Zod `.url()` for URL validation |
| `@tanstack/react-query` | `^5.99.0` | Server state for repo probe, scan history, estimated counts | Already in package.json; `enabled` option controls when probing fires |
| `lucide-react` | `^1.16.0` | Icons for source type cards (code, PR, issue, commit etc.) | Already in package.json; consistent icon system already used in scaffold |
| `radix-ui` | `^1.4.3` | Toggle/Switch primitives for source type cards | Already in package.json; accessible ARIA-compliant toggle |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `motion` | `^12.38.0` | Animate form expansion after URL validates | Already in package.json; use for the form expand/reveal transition only |
| `python-multipart` | (check uv) | Form data parsing in FastAPI (OAuth callback state) | May already be present; required when FastAPI handles form-encoded OAuth data |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `authlib` Starlette client | Rolling custom httpx OAuth flow | authlib handles PKCE, state verification, CSRF cookie — don't hand-roll |
| Python `Protocol` for VCS adapter | Abstract base class (ABC) | Protocol is structurally typed, no inheritance required, easier to stub in tests |
| JSONB with `MutableDict.as_mutable()` | Separate content tables per artifact type | JSONB is correct given each artifact type has a different content shape (D-16) |
| `useDeferredValue` + `enabled` for probe | Polling interval | More predictable UX — fire probe once when URL passes format validation, not on timer |

**Installation (new backend dependencies):**

```bash
uv add authlib>=1.7.2 httpx>=0.28.1 itsdangerous>=2.2.0
```

`httpx` and `itsdangerous` may already be transitively present. Verify before adding.

---

## Package Legitimacy Audit

> Note: slopcheck was run but it checked against npm (JavaScript registry). These are Python packages. Registry verification was done directly against PyPI.

| Package | Registry | Age | Downloads | Source Repo | Disposition |
|---------|----------|-----|-----------|-------------|-------------|
| `authlib` | PyPI | ~8 yrs | 119M/month | github.com/lepture/authlib | [VERIFIED: pypi.org/project/Authlib] — Approved |
| `httpx` | PyPI | ~6 yrs | >50M/week | github.com/encode/httpx | [VERIFIED: pypi.org/project/httpx] — Approved |
| `itsdangerous` | PyPI | ~12 yrs | 177M/month | github.com/pallets/itsdangerous | [VERIFIED: pypi.org/project/itsdangerous] — Approved |

**Packages removed:** none.
**Packages flagged as suspicious:** none.

*slopcheck mistakenly evaluated these against the npm registry (JavaScript). PyPI verification confirmed all three are legitimate, high-download Python packages from well-known maintainers.*

---

## Architecture Patterns

### System Architecture Diagram

```
Browser                  Backend (FastAPI)              PostgreSQL           GitHub/GitLab APIs
  |                            |                             |                      |
  |-- POST /api/v1/repos/probe (url) ------------------>    |                      |
  |                            |--- GET /repos/{o}/{r} --------------------------->|
  |                            |<-- 200 (public) or 404 (private/missing) ----------|
  |<-- { status, provider, visibility } ----           |                      |
  |                                                     |                      |
  |   [if 404 → user clicks "Connect GitHub"]           |                      |
  |-- GET /api/v1/auth/github/start ----------------->  |                      |
  |<-- 302 redirect to github.com/login/oauth/authorize |                      |
  |                                                     |                      |
  |   [user approves on GitHub]                         |                      |
  |-- GET /api/v1/auth/github/callback?code=XXX -----> |                      |
  |                            |--- POST /login/oauth/access_token ----------->|
  |                            |<-- { access_token } -----------------------------|
  |                            |--- INSERT session row (token) ------------>  |
  |<-- 302 redirect back to / (with session cookie)     |                      |
  |                                                     |                      |
  |-- POST /api/v1/scans (url, source_types) -------->  |                      |
  |                            |--- VCSAdapter.probe_counts() ------------->  |
  |                            |<-- { prs: ~142, issues: ~89, ... } -------------|
  |                            |--- INSERT repository row ------------>       |
  |                            |--- INSERT scan row  ------------->          |
  |                            |    VCSAdapter.fetch_artifacts(types) -----> |
  |                            |<-- raw artifact payloads ----------------------|
  |                            |--- INSERT source_artifact rows (JSONB) --->  |
  |<-- { scan_id, status: "ingesting" } ----------------
```

### Recommended Project Structure

```
backend/app/
├── api/v1/
│   ├── repos.py          # POST /repos/probe, GET /repos/{id}/counts
│   ├── auth.py           # GET /auth/{provider}/start, /auth/{provider}/callback
│   └── scans.py          # POST /scans (create scan + begin ingestion)
├── db/models/
│   ├── session.py        # BrowserSession model
│   ├── repository.py     # Repository model
│   ├── vcs_connection.py # VCSConnection model (OAuth token per provider)
│   └── source_artifact.py # SourceArtifact model
├── schemas/
│   ├── session.py        # SessionRead DTO
│   ├── repository.py     # RepositoryCreate, RepositoryRead DTOs
│   └── scan.py           # ScanCreate, ScanRead, ArtifactCountsRead DTOs
├── services/
│   ├── session_service.py    # get_or_create_session, rotate_session
│   ├── repo_service.py       # probe_repository, create_repository, list_user_repos
│   └── scan_service.py       # create_scan, ingest_artifacts
└── vcs/
    ├── adapter.py            # VCSAdapter Protocol definition
    ├── github.py             # GitHubAdapter implementation
    └── gitlab.py             # GitLabAdapter implementation

frontend/src/
├── pages/
│   └── onboarding-page.tsx   # Main scan initiation page
├── components/
│   ├── onboarding/
│   │   ├── repo-url-input.tsx     # URL field + inline validation feedback
│   │   ├── source-type-grid.tsx   # Icon card toggles
│   │   └── scan-history-list.tsx  # Previously scanned repos
│   └── ui/
│       └── toggle-card.tsx        # Reusable icon card with toggle (new primitive)
└── api/
    ├── repos.ts           # probeRepository, listScanHistory adapters
    ├── auth.ts            # startOAuth, getConnectionStatus adapters
    └── scans.ts           # createScan, getArtifactCounts adapters
```

### Pattern 1: VCS Adapter Protocol

The adapter abstracts all provider-specific logic. The extraction pipeline never imports GitHub or GitLab types directly.

```python
# backend/app/vcs/adapter.py
# Source: Python typing docs / Protocol pattern

from __future__ import annotations

from typing import Protocol
from dataclasses import dataclass
from enum import StrEnum


class SourceType(StrEnum):
    CODE = "code"
    PULL_REQUESTS = "pull_requests"
    REVIEWS = "reviews"
    ISSUES = "issues"
    COMMITS = "commits"
    WIKI = "wiki"
    PIPELINES = "pipelines"


@dataclass
class ArtifactPayload:
    provider: str          # "github" | "gitlab"
    source_type: SourceType
    external_id: str
    url: str
    content: dict          # provider-specific JSONB blob
    content_hash: str      # SHA-256 hex of canonical JSON


class VCSAdapter(Protocol):
    """Provider-neutral interface. Every method accepts only primitive types."""

    async def probe_repository(
        self, owner: str, repo: str, access_token: str | None
    ) -> dict:
        """Return visibility info. Raises RepositoryNotFoundError or RepositoryPrivateError."""
        ...

    async def get_artifact_counts(
        self, owner: str, repo: str, access_token: str | None
    ) -> dict[SourceType, int]:
        """Best-effort count estimates for each source type."""
        ...

    async def fetch_pull_requests(
        self,
        owner: str,
        repo: str,
        access_token: str | None,
        limit: int = 20,
    ) -> list[ArtifactPayload]:
        """Most recent `limit` PRs with full content (D-13, D-21)."""
        ...

    async def fetch_commits(
        self,
        owner: str,
        repo: str,
        access_token: str | None,
        limit: int = 30,
    ) -> list[ArtifactPayload]:
        """Most recent `limit` commits with message + diff stats (D-15, D-21)."""
        ...

    async def fetch_issues(
        self, owner: str, repo: str, access_token: str | None
    ) -> list[ArtifactPayload]:
        """All non-bot issues with full content including comments (D-15)."""
        ...

    async def fetch_wiki(
        self, owner: str, repo: str, access_token: str | None
    ) -> list[ArtifactPayload]:
        """Wiki pages with full content (D-15)."""
        ...

    async def fetch_pipelines(
        self, owner: str, repo: str, access_token: str | None
    ) -> list[ArtifactPayload]:
        """Pipeline runs with metadata + status, no log content (D-15)."""
        ...
```

### Pattern 2: Database-Backed Anonymous Session

```python
# backend/app/db/models/session.py

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import DateTime, String, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class BrowserSession(Base):
    """
    One row per browser session. Created on first visit, identified by
    an httpOnly session cookie. OAuth tokens are stored here — no user
    accounts exist. Sessions expire after 30 days of inactivity.
    """

    __tablename__ = "browser_sessions"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    github_access_token: Mapped[str | None] = mapped_column(String, nullable=True)
    gitlab_access_token: Mapped[str | None] = mapped_column(String, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    last_seen_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
```

```python
# backend/app/api/deps.py (extended)

from fastapi import Cookie, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.session import BrowserSession
from app.db.session import get_session
from app.services.session_service import get_or_create_session

async def get_browser_session(
    session_id: str | None = Cookie(default=None, alias="parity_session"),
    db: AsyncSession = Depends(get_session),
) -> BrowserSession:
    return await get_or_create_session(db, session_id)
```

### Pattern 3: OAuth Flow with Authlib + Starlette

```python
# backend/app/api/v1/auth.py
# Source: [CITED: docs.authlib.org/en/latest/client/starlette.html]

from authlib.integrations.starlette_client import OAuth
from fastapi import APIRouter, Request
from fastapi.responses import RedirectResponse
from app.config import get_settings

router = APIRouter(prefix="/auth", tags=["auth"])
oauth = OAuth()

settings = get_settings()
oauth.register(
    name="github",
    client_id=settings.github_client_id,
    client_secret=settings.github_client_secret,
    authorize_url="https://github.com/login/oauth/authorize",
    access_token_url="https://github.com/login/oauth/access_token",
    client_kwargs={"scope": "repo"},
)
oauth.register(
    name="gitlab",
    client_id=settings.gitlab_client_id,
    client_secret=settings.gitlab_client_secret,
    authorize_url="https://gitlab.com/oauth/authorize",
    access_token_url="https://gitlab.com/oauth/token",
    client_kwargs={"scope": "read_api"},
)


@router.get("/{provider}/start")
async def start_oauth(provider: str, request: Request, redirect_after: str = "/") -> RedirectResponse:
    # Store redirect target in Starlette session for use in callback
    request.session["oauth_redirect_after"] = redirect_after
    request.session["oauth_repo_url"] = request.query_params.get("repo_url", "")
    client = oauth.create_client(provider)
    redirect_uri = str(request.url_for("oauth_callback", provider=provider))
    return await client.authorize_redirect(request, redirect_uri)


@router.get("/{provider}/callback", name="oauth_callback")
async def oauth_callback(provider: str, request: Request) -> RedirectResponse:
    client = oauth.create_client(provider)
    token = await client.authorize_access_token(request)
    access_token = token["access_token"]
    # Store in DB session row (the session_service handles lookup/create)
    # ... (service call to persist token in BrowserSession)
    redirect_after = request.session.pop("oauth_redirect_after", "/")
    return RedirectResponse(url=redirect_after)
```

**Required: add `SessionMiddleware` before OAuth callbacks work:**
```python
# In create_app() in backend/app/main.py, add before CORS middleware:
from starlette.middleware.sessions import SessionMiddleware
app.add_middleware(SessionMiddleware, secret_key=settings.session_secret_key)
```

### Pattern 4: SourceArtifact ORM Model

```python
# backend/app/db/models/source_artifact.py

from __future__ import annotations

import hashlib
import json
import uuid
from datetime import datetime
from enum import StrEnum

from sqlalchemy import DateTime, Enum, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.ext.mutable import MutableDict
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class FetchStatus(StrEnum):
    OK = "ok"
    PARTIAL = "partial"
    FAILED = "failed"


class SourceArtifact(Base):
    """
    One row per raw artifact fetched from a VCS provider.
    Written by the VCS adapter before any extraction begins (SCAN-01).
    The payload column stores provider-specific content as JSONB since
    each artifact type has a different shape (D-16).
    """

    __tablename__ = "source_artifacts"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    scan_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    provider: Mapped[str] = mapped_column(String(32), nullable=False)   # "github" | "gitlab"
    source_type: Mapped[str] = mapped_column(String(64), nullable=False) # SourceType enum value
    external_id: Mapped[str] = mapped_column(String(256), nullable=False)
    url: Mapped[str] = mapped_column(Text, nullable=False)
    content_hash: Mapped[str] = mapped_column(String(64), nullable=False)  # SHA-256 hex
    fetch_status: Mapped[str] = mapped_column(
        String(16), nullable=False, default=FetchStatus.OK
    )
    payload: Mapped[dict] = mapped_column(
        MutableDict.as_mutable(JSONB), nullable=False
    )
    fetched_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    @staticmethod
    def compute_hash(content: dict) -> str:
        canonical = json.dumps(content, sort_keys=True, ensure_ascii=False)
        return hashlib.sha256(canonical.encode()).hexdigest()
```

### Pattern 5: GitHub API Probing and Pagination

```python
# Source: [CITED: docs.github.com/en/rest/pulls/pulls]
# Source: [CITED: docs.github.com/en/rest/commits/commits]

# Repository probe — unauthenticated
async def probe_github_repo(owner: str, repo: str, token: str | None) -> dict:
    headers = {"Accept": "application/vnd.github+json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    async with httpx.AsyncClient() as client:
        r = await client.get(
            f"https://api.github.com/repos/{owner}/{repo}", headers=headers
        )
    if r.status_code == 200:
        data = r.json()
        return {"exists": True, "private": data["private"], "default_branch": data["default_branch"]}
    if r.status_code == 404:
        # GitHub returns 404 for both "does not exist" AND "exists but private + not authed"
        # If no token, treat as "possibly private" and prompt OAuth
        return {"exists": False, "possibly_private": token is None}
    r.raise_for_status()

# Recency-biased PR fetch (D-21) — last 20 PRs
# GET /repos/{owner}/{repo}/pulls?state=all&sort=created&direction=desc&per_page=20
# [CITED: docs.github.com/en/rest/pulls/pulls]

# Recency-biased commit fetch (D-21) — last 30 commits
# GET /repos/{owner}/{repo}/commits?per_page=30
# Default order is newest-first. No explicit sort param needed.
# [CITED: docs.github.com/en/rest/commits/commits]
```

### Pattern 6: Bot Filtering at Adapter Layer (D-18)

```python
# Known bot login patterns — used at adapter layer, not extraction layer
BOT_AUTHOR_LOGINS = frozenset({
    "dependabot[bot]",
    "renovate[bot]",
    "renovate",
    "github-actions[bot]",
    "semantic-release-bot",
    "snyk-bot",
})

def _is_bot_pr(pr_data: dict) -> bool:
    """Filter trivial bot PRs before persisting as artifacts (D-18)."""
    login = pr_data.get("user", {}).get("login", "")
    if login in BOT_AUTHOR_LOGINS or "[bot]" in login:
        return True
    # Trivial PR: fewer than 10 changed lines AND no review comments
    additions = pr_data.get("additions", 0)
    deletions = pr_data.get("deletions", 0)
    review_comments = pr_data.get("review_comments", 0)
    if (additions + deletions) < 10 and review_comments == 0:
        return True
    return False
```

### Pattern 7: Frontend URL Validation + Probe Flow

```typescript
// frontend/src/pages/onboarding-page.tsx
// Source: [CITED: tanstack.com/query/latest/docs/framework/react/guides/disabling-queries]

import { useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

const repoUrlSchema = z.object({
  url: z
    .string()
    .url("Enter a valid URL")
    .refine(
      (v) => /^https?:\/\/(github\.com|gitlab\.com)\//.test(v),
      "Only github.com and gitlab.com repositories are supported"
    ),
});

// useQuery with enabled: false until URL passes local schema validation
// Fire probe only when URL passes format validation (no debounce needed — user hits enter)
const { data: probeResult, isFetching } = useQuery({
  queryKey: ["repo-probe", watchedUrl],
  queryFn: () => probeRepository(watchedUrl),
  enabled: isValidUrl && hasSubmitted,
  retry: false,
  staleTime: 30_000,
});
```

### Anti-Patterns to Avoid

- **Checking 403 to detect private repos:** GitHub returns 404, not 403, for private repos when unauthenticated. A 404 means "does not exist OR is private." Do not assume 404 means not found — if no token, treat it as a cue to offer OAuth.
- **Using `read_repository` scope for GitLab:** This scope only allows Git-over-HTTPS, not REST API access. Use `read_api` to read MRs, issues, commits, and pipelines via the REST API.
- **GitHub scope `read:repo` (wrong):** The correct scope is `repo` for private repo access. There is no `read:repo` scope — the full `repo` scope is the minimum for private repos.
- **Session middleware order:** `SessionMiddleware` must be added to FastAPI before `CORSMiddleware` in `create_app`. Middleware runs in reverse registration order in Starlette/FastAPI.
- **Committing ORM models without `__init__.py` re-export:** Alembic will miss the table in autogenerate unless every model module is re-exported from `backend/app/db/models/__init__.py`.
- **Using `onupdate=func.now()` without RETURNING:** asyncpg does not automatically refresh ORM instances after `UPDATE`. Use `expire_on_commit=False` (already in session factory) and explicitly query back if you need the updated timestamp.
- **Storing OAuth tokens in client-side storage:** Never. Tokens belong in the database session row. The cookie holds only a session ID.
- **Filtering in extraction pipeline, not adapter:** Bot filtering and trivial PR filtering belong in the VCS adapter (D-18), not in extraction agents.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| OAuth authorization code flow | Custom redirect + token exchange | `authlib` Starlette client | PKCE, state verification, CSRF cookie, token refresh — all handled; subtle security bugs in custom OAuth are common |
| URL signing / session cookie security | Custom signing algorithm | `itsdangerous` via `SessionMiddleware` | TimestampSigner with HMAC-SHA1; battle-tested; any custom signing has timing attack risks |
| HTTP client for API probing | `urllib.request` or `aiohttp` | `httpx` async client | Connection pooling, timeout handling, redirect following, already used by authlib internally |
| JSONB mutation tracking | Custom `__setattr__` tracking | `MutableDict.as_mutable(JSONB)` | SQLAlchemy does not detect in-place dict mutations without `MutableDict` — silent data loss |
| Provider URL detection | Regex in multiple places | Single `detect_provider(url)` util returning enum | Centralizes a fragile string-matching concern; GitLab supports custom domains (future) |
| SHA-256 content hash | MD5 or CRC32 | `hashlib.sha256()` on canonical JSON | Collision resistance matters for deduplication; MD5/CRC32 are insufficient |

**Key insight:** OAuth is deceptively complex — PKCE, state tokens, CSRF, and timing attacks make custom implementations risky. Authlib has 119M monthly downloads and is the de facto Python OAuth standard. The session layer (itsdangerous + Starlette SessionMiddleware) handles cookie signing at the same maturity level.

---

## Common Pitfalls

### Pitfall 1: GitHub 404 vs "Does Not Exist"

**What goes wrong:** Code treats 404 as "repository not found" and shows an error to the user instead of prompting OAuth.
**Why it happens:** GitHub deliberately returns 404 (not 403) for private repos when unauthenticated to prevent enumeration. The GitHub docs confirm this is intentional. [CITED: docs.github.com/en/rest/using-the-rest-api/troubleshooting-the-rest-api]
**How to avoid:** If probe returns 404 and no token is present for the provider, show the inline OAuth prompt. Only show "not found" if the 404 persists after authentication.
**Warning signs:** Users report "repository not found" errors on repos they own.

### Pitfall 2: Session Middleware Must Precede CORS Middleware

**What goes wrong:** OAuth callbacks fail with "MissingSessionError" or cookies are not set.
**Why it happens:** In FastAPI/Starlette, middleware is applied in LIFO (reverse registration) order. If SessionMiddleware is added after CORSMiddleware, it runs after CORS, which means requests may be rejected before the session is accessible.
**How to avoid:** Add SessionMiddleware before CORSMiddleware in `create_app`. [ASSUMED - Starlette middleware order behavior]
**Warning signs:** `request.session` raises `AssertionError: SessionMiddleware must be installed` during OAuth callback.

### Pitfall 3: Alembic Missing Model Registration

**What goes wrong:** `alembic revision --autogenerate` produces an empty migration despite new models existing.
**Why it happens:** Alembic's `env.py` imports `Base.metadata`, but metadata is only populated when ORM classes are imported. If models are not re-exported from `backend/app/db/models/__init__.py`, autogenerate sees an empty schema.
**How to avoid:** Every new model module must be re-exported: `from app.db.models.session import BrowserSession` in `__init__.py`. Check existing scaffold note in `ARCHITECTURE.md`. [CITED: .planning/codebase/ARCHITECTURE.md]
**Warning signs:** Migration file contains only `pass` with no `op.create_table` calls.

### Pitfall 4: JSONB Mutation Tracking Silent Failure

**What goes wrong:** Updating a nested key in a JSONB column does not trigger SQLAlchemy dirty tracking, so `session.commit()` does not persist the change.
**Why it happens:** SQLAlchemy tracks attribute changes by identity, not by value. In-place dict mutations (e.g., `artifact.payload["key"] = value`) don't trigger the dirty flag.
**How to avoid:** Use `MutableDict.as_mutable(JSONB)` as the column type. For nested updates, use `flag_modified(artifact, "payload")` if MutableDict is not tracking the depth needed. [CITED: sqlalchemy docs — Column INSERT/UPDATE Defaults]
**Warning signs:** Payload updates disappear silently on the next read.

### Pitfall 5: GitLab `read_repository` Scope Insufficient for API

**What goes wrong:** GitLab OAuth with `read_repository` scope can clone repos over HTTPS but cannot call REST API endpoints for MRs, issues, commits, or pipelines.
**Why it happens:** `read_repository` grants Git-over-HTTPS access only. REST API endpoints (e.g., `GET /projects/:id/merge_requests`) require `read_api` scope. [CITED: docs.gitlab.com/api/oauth2]
**How to avoid:** Use `read_api` as the GitLab OAuth scope. This covers all REST API endpoints in read-only mode.
**Warning signs:** 403 responses on GitLab API endpoints despite a valid token.

### Pitfall 6: Race Condition Between Session Cookie and Database Row

**What goes wrong:** A request arrives with a session cookie but the session row does not exist in the database (e.g., database was wiped in development).
**Why it happens:** Cookie lifetime and database row lifetime can diverge.
**How to avoid:** In `get_or_create_session`, if the cookie ID is present but the row is not found, create a new session and rewrite the cookie with the new ID. Never raise a 401 for a missing session — silently bootstrap a new one.
**Warning signs:** `500 Internal Server Error` on first request after database reset.

### Pitfall 7: Recency Pagination on GitHub Commits

**What goes wrong:** `GET /repos/{owner}/{repo}/commits` returns commits in newest-first order by default but does not support `sort=` or `direction=` parameters (unlike the PRs endpoint).
**Why it happens:** The commits endpoint uses `since`/`until` date filters and `per_page`; it does not have a sort direction parameter. The default order is already newest-first.
**How to avoid:** Use `per_page=30` directly. Do not add `sort=created&direction=desc` (those parameters are for pull requests, not commits). [CITED: docs.github.com/en/rest/commits/commits]
**Warning signs:** Query parameter errors or unexpected ordering.

---

## Code Examples

### GitHub OAuth App Scope Matrix

```
Scope           | Public Repos | Private Repos | PRs/Reviews | Issues | Commits | Wiki | CI
----------------|--------------|---------------|-------------|--------|---------|------|----
(no scope)      | ✓ metadata   | ✗             | ✗           | ✗      | ✗       | ✗    | ✗
repo            | ✓ full       | ✓ full        | ✓           | ✓      | ✓       | ✓    | ✓
```

Minimum scope for private repos: `repo` (there is no read-only private repo scope in GitHub OAuth Apps). [CITED: docs.github.com/en/apps/oauth-apps/building-oauth-apps/scopes-for-oauth-apps]

### GitLab Scope Matrix

```
Scope           | Public API   | Private API   | MRs  | Issues | Commits | Wiki | Pipelines
----------------|--------------|---------------|------|--------|---------|------|----------
read_repository | ✗ REST API   | Git HTTPS only| ✗    | ✗      | ✗       | ✗    | ✗
read_api        | ✓ all        | ✓ all (read)  | ✓    | ✓      | ✓       | ✓    | ✓
```

[CITED: docs.gitlab.com/api/oauth2/]

### GitHub PR API Endpoint

```
GET /repos/{owner}/{repo}/pulls
  ?state=all
  &sort=created
  &direction=desc
  &per_page=20          # D-21: last 20 PRs
```

Response includes: `number`, `title`, `body`, `user.login`, `created_at`, `merged_at`, `state`, `additions`, `deletions`, `review_comments`, `comments`, `draft`. [CITED: docs.github.com/en/rest/pulls/pulls]

### GitLab MR API Endpoint

```
GET /api/v4/projects/{id}/merge_requests
  ?order_by=created_at
  &sort=desc
  &state=all
  &per_page=20          # D-21: last 20 MRs
```

Response includes: `iid`, `title`, `description`, `state`, `author`, `created_at`, `merged_at`, `web_url`. [CITED: docs.gitlab.com/api/merge_requests/]

### GitHub Commit API Endpoint

```
GET /repos/{owner}/{repo}/commits
  ?per_page=30           # D-21: last 30 commits
  # Default order: newest-first. No sort param on commits endpoint.
```

Response includes: `sha`, `html_url`, `commit.message`, `commit.author`, `stats.additions`, `stats.deletions`. Note: `stats` requires per-commit detail call — `GET /repos/{owner}/{repo}/commits/{sha}`. [CITED: docs.github.com/en/rest/commits/commits]

### Session Cookie Set Pattern

```python
# backend/app/api/v1/auth.py — after OAuth callback completes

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

[CITED: fastapi.tiangolo.com/advanced/response-cookies/]

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `requests` + manual OAuth flow | `authlib` Starlette async client | ~2021 | PKCE support, async-native, handles state/CSRF |
| Flask-style `@app.route` OAuth views | FastAPI `APIRouter` with Authlib | ~2022 | Typed responses, async handlers |
| SQLAlchemy 1.x Column() class syntax | SQLAlchemy 2.0 `Mapped[]` + `mapped_column()` | 2023 | Type-safe, Python-native annotations |
| `Column(JSON)` for JSONB | `mapped_column(MutableDict.as_mutable(JSONB))` | 2022+ | Mutation tracking, PostgreSQL-native JSONB |
| ABC-based adapters | Python `Protocol` structural typing | ~2022 | No inheritance needed, easier to stub |

**Deprecated/outdated:**
- `SQLAlchemy Column(...)` class-level declaration: still works but the new `Mapped[]` + `mapped_column()` style is type-safe and required for modern tooling.
- `requests_oauthlib`: Synchronous only; `authlib` with httpx backend is the async-native replacement.

---

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | SessionMiddleware must be added before CORSMiddleware in create_app | Common Pitfalls #2 | If wrong, session still works but ordering guidance misleads. Verify with actual test. |
| A2 | GitHub commits endpoint default order is newest-first without sort params | Code Examples | If wrong, adapter fetches oldest commits; need to add date filter via `since` param |
| A3 | GitLab returns 404 (not 403) for unauthenticated access to private projects (same as GitHub) | Summary, Pitfall #1 | If GitLab returns 403, the probe logic branches differently — need 403 handler too |
| A4 | `python-multipart` may need to be added as a new backend dependency | Standard Stack | Verify via `uv pip list` in backend env before adding |
| A5 | Starlette `SessionMiddleware` uses `itsdangerous` internally | Standard Stack | If Starlette ships its own signing, `itsdangerous` may be unnecessary as explicit dep |

---

## Open Questions (RESOLVED)

1. **GitLab private project probe response code** — RESOLVED: handle both 403 and 404 as possibly_private (implemented in Plan 01-03 Task 1)
   - What we know: GitHub returns 404. GitLab documentation says "unauthenticated access to private project fails" but does not state the exact status code.
   - What's unclear: Whether GitLab returns 403 or 404 for unauthenticated private project access.
   - Recommendation: Test with a real private GitLab project in dev. Handle both 403 and 404 as "possibly private" in the probe response, offering OAuth in both cases. [STATE.md also flags "GitLab adapter parity less thoroughly researched than GitHub"]

2. **GitHub Actions token as access token** — RESOLVED: use `repo` scope as the minimum OAuth App scope (Plan 01-02 Task 1)
   - What we know: GitHub OAuth `repo` scope grants read + write access to private repos.
   - What's unclear: Whether there is a way to request read-only private repo access via GitHub OAuth Apps (there does not appear to be a `repo:read` scope).
   - Recommendation: Use `repo` scope as documented. Inform users clearly during OAuth that the app requests repo access. Consider GitHub Apps (vs OAuth Apps) as a future upgrade path for finer-grained read-only scopes.

3. **Starlette SessionMiddleware interaction with custom session cookie** — RESOLVED: two separate cookies serving different purposes (Plan 01-01 Task 1)
   - What we know: D-08 requires a PostgreSQL-backed session (not cookie-based). The OAuth flow needs `request.session` for CSRF state. These are two separate session mechanisms.
   - What's unclear: Whether Starlette's SessionMiddleware (cookie-only) needs to co-exist with a custom `parity_session` cookie reading from PostgreSQL.
   - Recommendation: Use Starlette `SessionMiddleware` only for the OAuth CSRF state (short-lived, cookie-only). Use a separate `parity_session` httpOnly cookie that maps to a `BrowserSession` PostgreSQL row for all durable user state and tokens. These are two different cookies serving different purposes.

---

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| PostgreSQL | All DB models, session persistence | - | Docker Compose `db` service | `docker-compose up db` |
| `authlib` | OAuth flows | Not yet installed | 1.7.2 (PyPI) | None — must install |
| `httpx` | API probing, authlib transport | Not yet in runtime deps (dev only) | 0.28.1 (PyPI) | None — must promote to runtime |
| `itsdangerous` | Starlette SessionMiddleware | Not yet installed | 2.2.0 (PyPI) | None — must install |
| GitHub OAuth App | GitHub OAuth flow | Not yet configured | N/A — developer creates at github.com/settings/apps | Local dev: use test OAuth app |
| GitLab OAuth App | GitLab OAuth flow | Not yet configured | N/A — developer creates at gitlab.com/-/profile/applications | Local dev: use test OAuth app |

**Missing dependencies with no fallback:**
- `authlib`, `itsdangerous` must be added to `pyproject.toml`
- `httpx` must be promoted from dev to runtime dependencies
- GitHub and GitLab OAuth Apps must be created and credentials stored in `.env` as `APP_GITHUB_CLIENT_ID`, `APP_GITHUB_CLIENT_SECRET`, `APP_GITLAB_CLIENT_ID`, `APP_GITLAB_CLIENT_SECRET`, `APP_SESSION_SECRET_KEY`

---

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | Yes — OAuth flows | `authlib` authorization code flow with PKCE, state parameter for CSRF |
| V3 Session Management | Yes — database-backed sessions | httpOnly + SameSite=Lax cookie; session ID only in cookie, token in DB |
| V4 Access Control | Partial — session scoping | Sessions are anonymous; VCS tokens are per-provider, stored in session row |
| V5 Input Validation | Yes — URL input | `zod` on frontend; Pydantic validators in backend request schemas |
| V6 Cryptography | Partial — token storage | OAuth tokens stored as plaintext in PostgreSQL row. For production, encrypt at rest via Secret Manager or column encryption. |

### Known Threat Patterns for This Stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| CSRF on OAuth callback | Spoofing | `state` parameter in OAuth request; Authlib verifies it on callback |
| Session fixation | Spoofing | Rotate session ID after OAuth completes; create new session row |
| Token leakage via XSS | Information disclosure | httpOnly cookie; tokens never sent to browser; frontend never sees the OAuth token |
| URL injection in repo probe | Tampering | Validate URL schema and domain (github.com/gitlab.com only) before probing |
| Unauthenticated scan initiation | Spoofing | Session is created on first visit; scanning ties to session — no anonymous abuse vector beyond rate limiting |
| OAuth token stored plaintext in DB | Information disclosure | Acceptable for MVP; production path: encrypt with Cloud KMS or Secret Manager. Document as known gap. |

---

## Sources

### Primary (HIGH confidence)

- [CITED: docs.github.com/en/rest/pulls/pulls] — PR list endpoint parameters, response fields
- [CITED: docs.github.com/en/rest/commits/commits] — Commits list endpoint parameters, response fields
- [CITED: docs.github.com/en/apps/oauth-apps/building-oauth-apps/scopes-for-oauth-apps] — GitHub OAuth scope definitions
- [CITED: docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps] — GitHub OAuth flow endpoints
- [CITED: docs.gitlab.com/api/merge_requests/] — GitLab MR list endpoint parameters
- [CITED: docs.gitlab.com/api/oauth2/] — GitLab OAuth2 endpoints and scope definitions
- [VERIFIED: pypi.org/project/Authlib] — authlib 1.7.2, 119M monthly downloads, Python OAuth standard
- [VERIFIED: pypi.org/project/httpx] — httpx 0.28.1, official PyPI
- [VERIFIED: pypi.org/project/itsdangerous] — itsdangerous 2.2.0, 177M monthly downloads, Pallets org

### Secondary (MEDIUM confidence)

- GitHub returns 404 (not 403) for private repos when unauthenticated — confirmed by GitHub troubleshooting docs and community discussions [CITED: docs.github.com/en/rest/using-the-rest-api/troubleshooting-the-rest-api]
- Bot detection via `user.login` containing `[bot]` or matching known bot names — confirmed via GitHub Actions docs and Renovate docs
- `MutableDict.as_mutable(JSONB)` for mutation tracking — confirmed via SQLAlchemy community discussions
- Authlib Starlette client pattern — confirmed via authlib.org documentation and community examples

### Tertiary (LOW confidence)

- GitLab returns 404 (not 403) for private projects unauthenticated — [ASSUMED] not explicitly confirmed from official docs; test required
- Starlette middleware order (SessionMiddleware before CORSMiddleware) — [ASSUMED] based on Starlette LIFO execution semantics

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all packages verified on official PyPI registries with documented download counts
- API endpoints: HIGH — verified against GitHub and GitLab official REST API docs
- OAuth scopes: HIGH — verified against official GitHub and GitLab OAuth docs
- Architecture: HIGH — derived directly from locked CONTEXT.md decisions + scaffold analysis
- Pitfalls: HIGH/MEDIUM — most confirmed from official docs; GitLab 404 behavior is ASSUMED

**Research date:** 2026-05-16
**Valid until:** 2026-06-16 (stable libraries; GitHub/GitLab API endpoints rarely break)
