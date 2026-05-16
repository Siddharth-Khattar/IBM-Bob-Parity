---
phase: 01-foundation-authorization
plan: "02"
subsystem: api, ui
tags: [oauth, authlib, github, session-rotation, fastapi, react-router]

requires:
  - "01-01 (BrowserSession model, SessionMiddleware, config.py OAuth fields)"
provides:
  - "GET /api/v1/auth/{provider}/start OAuth redirect endpoint"
  - "GET /api/v1/auth/{provider}/callback token exchange endpoint"
  - "store_github_token service function for token persistence"
  - "rotate_session service function for session fixation prevention"
  - "OAuthPrompt frontend component for inline private-repo OAuth prompt"
  - "getGitHubOAuthUrl/getGitLabOAuthUrl centralized URL construction"
  - "Post-OAuth repo_url pre-fill via useSearchParams"
  - "is_private field on ProbeResult for accessible private repos"
affects: [03-gitlab-adapter, extraction-pipeline, scan-orchestration]

tech-stack:
  added: []
  patterns: [authlib-starlette-oauth, session-rotation-post-oauth, two-cookie-csrf-pattern]

key-files:
  created:
    - backend/app/api/v1/auth.py
    - backend/tests/test_oauth.py
    - frontend/src/api/auth.ts
    - frontend/src/components/onboarding/oauth-prompt.tsx
  modified:
    - backend/app/api/v1/router.py
    - backend/app/services/session_service.py
    - backend/app/schemas/repository.py
    - backend/app/services/repo_service.py
    - frontend/src/pages/onboarding-page.tsx
    - shared/api/openapi.json
    - shared/api/generated/types.gen.ts
    - shared/api/generated/sdk.gen.ts
    - shared/api/generated/schemas.gen.ts
    - shared/api/generated/index.ts

key-decisions:
  - "Two-cookie pattern confirmed: Starlette SessionMiddleware for OAuth CSRF state only, parity_session cookie for durable PostgreSQL-backed session"
  - "Session rotation after OAuth creates a new BrowserSession row (old session left intact for in-flight requests)"
  - "Added is_private to ProbeResult so frontend can distinguish 'private but accessible' from 'possibly private'"

patterns-established:
  - "Authlib Starlette OAuth: register at module level, start_oauth stores state in request.session, callback exchanges and redirects"
  - "Session rotation: new row with copied tokens, old row abandoned (not deleted)"
  - "OAuth URL construction centralized in frontend/src/api/auth.ts"
  - "Post-OAuth redirect carries repo_url as query param, useSearchParams reads on mount"

requirements-completed: [VCS-02]

duration: 6min
completed: 2026-05-16
---

# Phase 1 Plan 02: GitHub OAuth Authorization Flow Summary

**Authlib-powered GitHub OAuth with session rotation, inline OAuthPrompt component, and post-OAuth URL pre-fill for private repository access**

## Performance

- **Duration:** 6 min
- **Started:** 2026-05-16T17:38:13Z
- **Completed:** 2026-05-16T17:45:12Z
- **Tasks:** 2
- **Files modified:** 14

## Accomplishments

- Full GitHub OAuth authorization code flow via Authlib Starlette client
- Session rotation after token storage to prevent session fixation (T-02-02)
- Inline OAuthPrompt component that surfaces when probe returns possibly_private=true
- Post-OAuth redirect preserves repo URL and auto-triggers re-probe on return
- Source type grid now expands for both public and authenticated private repos

## Task Commits

Each task was committed atomically:

1. **Task 1: GitHub OAuth endpoints, session rotation, token storage** - `8baee18` (feat)
2. **Task 2: OAuthPrompt UI, post-OAuth URL pre-fill, is_private probe field** - `6f4641c` (feat)

## Files Created/Modified

### Backend
- `backend/app/api/v1/auth.py` - OAuth start redirect and callback token exchange endpoints
- `backend/app/api/v1/router.py` - Auth router mounted (replaced Plan 01 placeholder comment)
- `backend/app/services/session_service.py` - Added store_github_token and rotate_session functions
- `backend/app/schemas/repository.py` - Added is_private field to ProbeResult
- `backend/app/services/repo_service.py` - Probe now sets is_private for authenticated private repos
- `backend/tests/test_oauth.py` - Tests for token storage, session rotation, and endpoint behavior

### Frontend
- `frontend/src/api/auth.ts` - Centralized OAuth URL construction functions
- `frontend/src/components/onboarding/oauth-prompt.tsx` - Inline OAuth prompt with lock icon
- `frontend/src/pages/onboarding-page.tsx` - OAuthPrompt integration, useSearchParams pre-fill, canProceed logic

### Shared/Generated
- `shared/api/openapi.json` - Updated with auth endpoints and is_private field
- `shared/api/generated/types.gen.ts` - ProbeResult now includes is_private
- `shared/api/generated/sdk.gen.ts` - New startOAuth and oauthCallback operations
- `shared/api/generated/schemas.gen.ts` - Updated validation schemas
- `shared/api/generated/index.ts` - Re-exports updated

## Decisions Made

- Confirmed two-cookie pattern: Starlette SessionMiddleware handles OAuth CSRF state (short-lived cookie), while parity_session cookie maps to PostgreSQL BrowserSession row for durable state. These are independent mechanisms sharing no state.
- Session rotation creates a new row rather than updating the existing one. The old session row is left intact so any in-flight requests still resolve without error. Old sessions naturally expire via last_seen_at aging.
- Added `is_private` boolean to ProbeResult because after OAuth, a probe returns `exists=true, private=true` but the original schema only had `is_public` and `possibly_private`, leaving no way for the frontend to know the private repo was now accessible.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing Critical] ProbeResult missing is_private field for authenticated private repos**
- **Found during:** Task 2
- **Issue:** After OAuth, probing a private repo with stored token returns is_public=false, possibly_private=false. Without is_private, the frontend had no signal to expand the source type grid.
- **Fix:** Added is_private field to ProbeResult schema and set it in repo_service when probe returns exists=True and private=True
- **Files modified:** backend/app/schemas/repository.py, backend/app/services/repo_service.py
- **Committed in:** 6f4641c

---

**Total deviations:** 1 auto-fixed (missing critical functionality)
**Impact on plan:** Necessary for correctness; without is_private the OAuth flow would complete but the user would be stuck on the probe result.

## Issues Encountered

None beyond the auto-fixed deviation above.

## Known Stubs

- `frontend/src/api/auth.ts` getGitLabOAuthUrl is a placeholder (GitLab OAuth is Plan 03)
- Backend auth.py only registers GitHub OAuth client; GitLab registration deferred to Plan 03

## Threat Surface Compliance

All threat model items from T-02-01 through T-02-05 are addressed:
- T-02-01 (CSRF state): Authlib handles state parameter via Starlette session automatically
- T-02-02 (Session fixation): rotate_session creates new row after OAuth
- T-02-03 (Plaintext token): Accepted for MVP; token in DB, not in cookie
- T-02-04 (Open redirect): redirect_after is hardcoded to "/"; repo_url appended as query param
- T-02-05 (repo scope write): Accepted; no write operations performed

## Self-Check: PASSED
