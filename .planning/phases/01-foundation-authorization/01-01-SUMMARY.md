---
phase: 01-foundation-authorization
plan: "01"
subsystem: api, database, ui
tags: [fastapi, sqlalchemy, postgresql, alembic, react, tanstack-query, httpx, github-api, pydantic, zod]

requires: []
provides:
  - "5 ORM models: BrowserSession, Repository, VCSConnection, Scan, SourceArtifact"
  - "VCSAdapter Protocol with SourceType StrEnum and ArtifactPayload dataclass"
  - "GitHubAdapter for PR/commit fetching with bot filtering"
  - "POST /api/v1/repos/probe endpoint for URL validation"
  - "GET /api/v1/repos/{id}/counts endpoint for artifact count estimation (D-11)"
  - "POST /api/v1/scans endpoint creating durable Scan rows"
  - "OnboardingPage at / with progressive disclosure UX"
  - "SessionMiddleware + BrowserSessionDep for anonymous session management"
  - "Frontend API adapters: repos.ts and scans.ts"
affects: [02-github-oauth, 03-extraction-pipeline, scan-orchestration]

tech-stack:
  added: [authlib, itsdangerous, httpx, starlette-sessions]
  patterns: [vcs-adapter-protocol, service-flush-only, browser-session-cookie, progressive-disclosure-ui]

key-files:
  created:
    - backend/app/db/models/browser_session.py
    - backend/app/db/models/repository.py
    - backend/app/db/models/vcs_connection.py
    - backend/app/db/models/scan.py
    - backend/app/db/models/source_artifact.py
    - backend/app/vcs/adapter.py
    - backend/app/vcs/github.py
    - backend/app/services/session_service.py
    - backend/app/services/repo_service.py
    - backend/app/services/scan_service.py
    - backend/app/api/v1/repos.py
    - backend/app/api/v1/scans.py
    - backend/app/schemas/repository.py
    - backend/app/schemas/scan.py
    - backend/app/schemas/session.py
    - frontend/src/pages/onboarding-page.tsx
    - frontend/src/components/onboarding/repo-url-input.tsx
    - frontend/src/components/onboarding/source-type-grid.tsx
    - frontend/src/components/ui/toggle-card.tsx
    - frontend/src/api/repos.ts
    - frontend/src/api/scans.ts
  modified:
    - backend/app/config.py
    - backend/app/main.py
    - backend/app/api/deps.py
    - backend/app/api/v1/router.py
    - backend/app/db/models/__init__.py
    - backend/app/schemas/__init__.py
    - frontend/src/app/router.tsx

key-decisions:
  - "JSON column for source_types instead of PostgreSQL ARRAY for SQLite test compatibility"
  - "GitBranch icon instead of removed Github icon from lucide-react"
  - "Artifact counts fetched after scan completes (repositoryId only available post-probe-and-create)"

patterns-established:
  - "VCS Protocol: structural typing via Python Protocol, no ABC inheritance"
  - "Service flush-only: services call db.add() + db.flush(), never db.commit()"
  - "BrowserSession cookie: parity_session cookie with 30-day max-age"
  - "Progressive disclosure: URL input always visible, source grid expands after probe"
  - "ToggleCard primitive: cva variants + data-slot convention for new UI primitives"

requirements-completed: [VCS-01, VCS-04, VCS-05, SCAN-01]

duration: 15min
completed: 2026-05-16
---

# Phase 1 Plan 01: Foundation & Authorization - First Vertical Slice Summary

**Public GitHub repo URL to validated probe, source type selection, and durable scan with artifact persistence in PostgreSQL**

## Performance

- **Duration:** 15 min
- **Started:** 2026-05-16T17:18:19Z
- **Completed:** 2026-05-16T17:33:41Z
- **Tasks:** 3
- **Files modified:** 39

## Accomplishments

- Full-stack vertical slice from URL paste to persisted artifacts in PostgreSQL
- 5 new database tables with Alembic migration in correct FK dependency order
- VCSAdapter Protocol enabling future provider additions without pipeline changes
- GitHubAdapter with PR bot filtering, commit fetching, and Link-header count estimation
- Onboarding page with progressive disclosure UX (D-01/D-02/D-03/D-09/D-10/D-11)

## Task Commits

Each task was committed atomically:

1. **Task 1: Database models, session infrastructure, and backend config** - `a244991` (feat)
2. **Task 2: VCS adapter, GitHub adapter, probe/counts/scan endpoints** - `130b264` (feat)
3. **Task 3: Onboarding page with URL input, source type grid, Start Scan CTA** - `68660e4` (feat)

## Files Created/Modified

### Backend
- `backend/app/db/models/scan.py` - Durable Scan ORM model with ScanStatus StrEnum
- `backend/app/db/models/source_artifact.py` - SourceArtifact with MutableDict JSONB and compute_hash
- `backend/app/db/models/browser_session.py` - Anonymous session persistence with token columns
- `backend/app/db/models/repository.py` - Repository with session FK and natural key
- `backend/app/db/models/vcs_connection.py` - OAuth connection per provider per session
- `backend/app/vcs/adapter.py` - VCSAdapter Protocol, SourceType StrEnum, ArtifactPayload dataclass
- `backend/app/vcs/github.py` - GitHubAdapter with bot filter, probe, counts, PR/commit fetch
- `backend/app/services/scan_service.py` - create_scan + ingest_artifacts orchestration
- `backend/app/services/repo_service.py` - URL parsing, adapter factory, probe orchestration
- `backend/app/services/session_service.py` - get_or_create_session with DB wipe recovery
- `backend/app/api/v1/repos.py` - POST /probe and GET /{id}/counts endpoints
- `backend/app/api/v1/scans.py` - POST /scans endpoint returning ScanRead from ORM
- `backend/app/config.py` - OAuth + session_secret_key fields with production validator
- `backend/app/main.py` - SessionMiddleware added before RequestContextMiddleware

### Frontend
- `frontend/src/pages/onboarding-page.tsx` - Main scan initiation page with progressive disclosure
- `frontend/src/components/onboarding/repo-url-input.tsx` - Zod + react-hook-form URL validation
- `frontend/src/components/onboarding/source-type-grid.tsx` - 7-type toggle grid with stub badges
- `frontend/src/components/ui/toggle-card.tsx` - Reusable cva-based toggle card primitive
- `frontend/src/api/repos.ts` - probeRepository + getArtifactCounts adapters
- `frontend/src/api/scans.ts` - createScan adapter
- `frontend/src/app/router.tsx` - Index route updated to OnboardingPage

## Decisions Made

- Used JSON column instead of PostgreSQL ARRAY for `scan.source_types` to maintain SQLite test harness compatibility. JSON maps to JSONB on PostgreSQL and works transparently on SQLite.
- Replaced deprecated `Github` lucide-react icon with `GitBranch` as a generic VCS provider icon in the URL input badge.
- Artifact counts are fetched after scan completion (since repositoryId is only available after the repo is created during scan flow). The counts query fires once the scan mutation returns a repository_id.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] SQLite incompatibility with PostgreSQL ARRAY type**
- **Found during:** Task 1 (database models)
- **Issue:** Tests use SQLite in-memory DB, which doesn't support PostgreSQL ARRAY type for scan.source_types
- **Fix:** Changed source_types column from ARRAY(String) to JSON, which works on both PostgreSQL and SQLite
- **Files modified:** backend/app/db/models/scan.py, migration file
- **Verification:** Tests pass with SQLite, JSON maps to JSONB on PostgreSQL
- **Committed in:** a244991

**2. [Rule 3 - Blocking] Migration file referenced unimported Text() symbol**
- **Found during:** Task 1 (database models)
- **Issue:** Alembic autogenerate produced `postgresql.JSONB(astext_type=Text())` which fails on SQLite and misses import
- **Fix:** Changed JSONB to sa.JSON() in migration for cross-DB compatibility
- **Files modified:** migration file
- **Committed in:** a244991

**3. [Rule 1 - Bug] Existing tests broke due to new session_secret_key validator**
- **Found during:** Task 1 (backend config)
- **Issue:** Production settings tests didn't supply session_secret_key, triggering new validator before the test's intended validator
- **Fix:** Added session_secret_key parameter to production test Settings instantiations
- **Files modified:** backend/tests/test_health.py
- **Committed in:** a244991

**4. [Rule 3 - Blocking] lucide-react Github icon removed in recent versions**
- **Found during:** Task 3 (onboarding page)
- **Issue:** `Github` icon no longer exported from lucide-react; TypeScript compilation failed
- **Fix:** Replaced with `GitBranch` as a generic VCS provider icon
- **Files modified:** frontend/src/components/onboarding/repo-url-input.tsx
- **Committed in:** 68660e4

**5. [Rule 3 - Blocking] TypeScript erasableSyntaxOnly rejects constructor parameter properties**
- **Found during:** Task 3 (API adapters)
- **Issue:** `public readonly` constructor params not allowed with erasableSyntaxOnly tsconfig
- **Fix:** Refactored ApiError classes to use explicit field declarations instead of parameter properties
- **Files modified:** frontend/src/api/repos.ts, frontend/src/api/scans.ts
- **Committed in:** 68660e4

---

**Total deviations:** 5 auto-fixed (1 bug, 4 blocking)
**Impact on plan:** All auto-fixes necessary for correctness and build compatibility. No scope creep.

## Issues Encountered

None beyond the auto-fixed deviations above.

## User Setup Required

External services require manual configuration before running the full OAuth flow (Plan 02). For Plan 01, the app works without OAuth credentials since it only probes public repositories. See the plan frontmatter `user_setup` section for details on setting APP_GITHUB_CLIENT_ID, APP_GITHUB_CLIENT_SECRET, and APP_SESSION_SECRET_KEY.

## Known Stubs

- `backend/app/vcs/github.py` fetch_issues, fetch_wiki, fetch_pipelines return empty lists (D-20: deferred to Phase 2)
- `frontend/src/components/onboarding/source-type-grid.tsx` shows "Coming soon" badge on reviews, issues, wiki, pipelines cards (intentional UX indicator)

## Next Phase Readiness

- Foundation database tables are ready for OAuth token storage (Plan 02)
- VCSAdapter Protocol enables GitLab adapter addition (Plan 03) without pipeline changes
- SessionMiddleware is wired and ready for Authlib OAuth integration
- BrowserSessionDep provides session context for all future authenticated endpoints
- Generated API SDK includes all three new operations for frontend consumption

## Self-Check: PASSED

All 13 key files verified present. All 3 task commits verified in git log.

---
*Phase: 01-foundation-authorization*
*Completed: 2026-05-16*
