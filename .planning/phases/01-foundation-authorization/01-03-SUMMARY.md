---
phase: 01-foundation-authorization
plan: "03"
subsystem: api, vcs, ui
tags: [gitlab, oauth, authlib, httpx, react, tanstack-query, scan-history]

requires:
  - "01-02 (GitHub OAuth endpoints, session rotation, store_github_token)"
provides:
  - "GitLab OAuth registration with read_api scope"
  - "store_gitlab_token session service function"
  - "GitLabAdapter implementing VCSAdapter Protocol for MRs and commits"
  - "get_vcs_adapter returns GitLabAdapter for gitlab provider"
  - "GET /api/v1/repos/ (listSessionRepositories) endpoint"
  - "ScanHistoryList UI component with click-to-prefill"
  - "listScanHistory frontend API adapter"
affects: [extraction-pipeline, scan-orchestration, future-phases]

tech-stack:
  added: []
  patterns: [gitlab-vcs-adapter, link-header-count-estimation, session-scoped-history]

key-files:
  created:
    - backend/app/vcs/gitlab.py
    - backend/tests/test_gitlab.py
    - frontend/src/components/onboarding/scan-history-list.tsx
  modified:
    - backend/app/api/v1/auth.py
    - backend/app/api/v1/repos.py
    - backend/app/services/session_service.py
    - backend/app/services/repo_service.py
    - backend/app/vcs/__init__.py
    - frontend/src/api/repos.ts
    - frontend/src/pages/onboarding-page.tsx
    - shared/api/openapi.json
    - shared/api/generated/types.gen.ts
    - shared/api/generated/sdk.gen.ts
    - shared/api/generated/schemas.gen.ts
    - shared/api/generated/index.ts

key-decisions:
  - "GitLab OAuth uses read_api scope (never read_repository) per RESEARCH.md Pitfall #5"
  - "Probe handles both 403 and 404 as possibly_private since GitLab behavior varies per Open Questions #1"
  - "Scan history deprioritized visually once user has an active scan flow (canProceed hides it)"

patterns-established:
  - "GitLab adapter mirrors GitHub adapter structure: same method signatures, same bot filtering pattern"
  - "Link header count estimation works identically for both providers (RFC 5988)"
  - "Session-scoped history query: simple limit-10 ordered-by-created_at-desc pattern"

requirements-completed: [VCS-03]

duration: 7min
completed: 2026-05-16
---

# Phase 1 Plan 03: GitLab OAuth, VCS Adapter, and Scan History Summary

**GitLab OAuth flow with read_api scope, GitLabAdapter for MR/commit ingestion with bot filtering and Link-header count estimation, and session-scoped scan history UI**

## Performance

- **Duration:** 7 min
- **Started:** 2026-05-16T17:49:00Z
- **Completed:** 2026-05-16T17:56:14Z
- **Tasks:** 2
- **Files modified:** 15

## Accomplishments

- Full GitLab OAuth authorization code flow via existing Authlib Starlette pattern
- GitLabAdapter implementing all 7 VCSAdapter Protocol methods (MRs + commits active, rest stubbed)
- Bot filtering for GitLab MRs: known bot usernames, -bot suffix detection, trivial MR heuristic
- Defensive probe handling for both 403 and 404 GitLab responses as "possibly_private"
- Link header page-1 estimation for artifact counts (same approach as GitHub)
- Scan history endpoint returning up to 10 most recent session-scoped repositories
- ScanHistoryList component with provider badges, relative time, and click-to-prefill
- Phase 1 complete: all 6 requirements delivered (VCS-01 through VCS-05, SCAN-01)

## Task Commits

Each task was committed atomically:

1. **Task 1: GitLab OAuth endpoints, session token store, GitLab VCS adapter** - `e875402` (feat)
2. **Task 2: Scan history endpoint and ScanHistoryList UI component** - `104a25c` (feat)

## Files Created/Modified

### Backend
- `backend/app/vcs/gitlab.py` - GitLabAdapter with probe, fetch_pull_requests, fetch_commits, get_artifact_counts
- `backend/app/api/v1/auth.py` - Added GitLab oauth.register with read_api scope, provider-conditional token storage
- `backend/app/services/session_service.py` - Added store_gitlab_token function
- `backend/app/services/repo_service.py` - GitLabAdapter factory resolution, list_session_repositories service
- `backend/app/api/v1/repos.py` - GET / listSessionRepositories endpoint, gitlab token passthrough in counts
- `backend/app/vcs/__init__.py` - Export GitHubAdapter and GitLabAdapter
- `backend/tests/test_gitlab.py` - 14 tests covering probe 403/404, bot filtering, Link header parsing, token storage

### Frontend
- `frontend/src/components/onboarding/scan-history-list.tsx` - ScanHistoryList with provider badges and relative time
- `frontend/src/api/repos.ts` - listScanHistory adapter wrapping listSessionRepositoriesSdk
- `frontend/src/pages/onboarding-page.tsx` - Scan history query + ScanHistoryList integration

### Shared/Generated
- `shared/api/openapi.json` - Updated with listSessionRepositories endpoint and RepositoryRead schema
- `shared/api/generated/types.gen.ts` - RepositoryRead type, ListSessionRepositories types
- `shared/api/generated/sdk.gen.ts` - listSessionRepositories function
- `shared/api/generated/schemas.gen.ts` - RepositoryRead validation schema
- `shared/api/generated/index.ts` - Re-exports updated

## Decisions Made

- GitLab OAuth scope is `read_api` (not `read_repository`). The `read_repository` scope only grants Git-over-HTTPS clone access and cannot call REST API endpoints for MRs, commits, or project metadata.
- GitLab probe handles both HTTP 403 and 404 as "possibly private" since GitLab documentation doesn't specify which code is returned for unauthenticated access to private projects. This defensive approach prevents false-negative "not found" responses for private repos.
- Scan history list is deprioritized (hidden) once `canProceed` is true, keeping the UI focused on the active scan flow while still providing discoverability for returning users.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None. All checks (lint, typecheck, format, test, build) passed clean after each task.

## Known Stubs

- `backend/app/vcs/gitlab.py` fetch_issues, fetch_wiki, fetch_pipelines return empty lists (D-20: deferred to Phase 2)
- GitLab MR fetch does not retrieve notes/reviews content (deferred to Phase 2 reviews support)

## Threat Surface Compliance

All threat model items from T-03-01 through T-03-SC are addressed:
- T-03-01 (GitLab OAuth callback CSRF): Same Authlib state parameter verification via Starlette session cookie
- T-03-02 (Token storage): Accepted for MVP, same as GitHub (T-02-03)
- T-03-03 (Probe 403 handling): Both 403 and 404 treated as possibly_private
- T-03-04 (Session-scoped history): GET /repos/ filters by browser_session.id via BrowserSessionDep
- T-03-SC (No new packages): Confirmed no new dependencies added

## Self-Check: PASSED
