---
phase: 01-foundation-authorization
reviewed: 2026-05-16T12:00:00Z
depth: deep
files_reviewed: 28
files_reviewed_list:
  - backend/app/db/models/__init__.py
  - backend/app/db/models/browser_session.py
  - backend/app/db/models/repository.py
  - backend/app/db/models/scan.py
  - backend/app/db/models/source_artifact.py
  - backend/app/db/models/vcs_connection.py
  - backend/app/schemas/__init__.py
  - backend/app/schemas/repository.py
  - backend/app/schemas/scan.py
  - backend/app/schemas/session.py
  - backend/app/services/__init__.py
  - backend/app/services/session_service.py
  - backend/app/services/repo_service.py
  - backend/app/services/scan_service.py
  - backend/app/vcs/__init__.py
  - backend/app/vcs/adapter.py
  - backend/app/vcs/github.py
  - backend/app/vcs/gitlab.py
  - backend/app/api/v1/__init__.py
  - backend/app/api/v1/auth.py
  - backend/app/api/v1/repos.py
  - backend/app/api/v1/scans.py
  - backend/app/api/v1/router.py
  - backend/tests/test_oauth.py
  - backend/tests/test_gitlab.py
  - frontend/src/pages/onboarding-page.tsx
  - frontend/src/components/onboarding/repo-url-input.tsx
  - frontend/src/components/onboarding/source-type-grid.tsx
  - frontend/src/components/onboarding/oauth-prompt.tsx
  - frontend/src/components/onboarding/scan-history-list.tsx
  - frontend/src/api/auth.ts
  - frontend/src/api/repos.ts
  - frontend/src/api/scans.ts
findings:
  critical: 5
  warning: 9
  info: 3
  total: 17
status: issues_found
---

# Phase 1: Code Review Report

**Reviewed:** 2026-05-16T12:00:00Z
**Depth:** deep
**Files Reviewed:** 28+
**Status:** issues_found

## Summary

Phase 1 implements anonymous browser sessions, OAuth flows (GitHub/GitLab), repository probing, scan creation, artifact ingestion, and a frontend onboarding page. The architecture is generally sound: clean Protocol-based adapter pattern, proper unit-of-work boundaries, session rotation for fixation prevention. However, several security vulnerabilities and logic bugs exist that could lead to data exposure, authorization bypasses, and plaintext token storage at rest.

## Critical Issues

### CR-01: OAuth Access Tokens Stored in Plaintext in Database

**File:** `backend/app/db/models/browser_session.py:20-21`, `backend/app/db/models/vcs_connection.py:22`
**Issue:** GitHub and GitLab OAuth access tokens are stored as plain `String` columns with no encryption. If the database is compromised (SQL injection elsewhere, backup leak, misconfigured access), all user OAuth tokens are immediately usable by an attacker. The VCSConnection model also stores `access_token` in plaintext. These tokens grant access to private repositories, which is the core trust boundary of this application.
**Fix:** Encrypt tokens at rest using a symmetric encryption scheme (e.g., Fernet with a key from `APP_ENCRYPTION_KEY` env var). Decrypt only at the point of use in the VCS adapter calls.
```python
from cryptography.fernet import Fernet
# In a crypto utility module:
def encrypt_token(plaintext: str, key: bytes) -> str:
    return Fernet(key).encrypt(plaintext.encode()).decode()

def decrypt_token(ciphertext: str, key: bytes) -> str:
    return Fernet(key).decrypt(ciphertext.encode()).decode()
```

### CR-02: Missing Authorization Check on Scan Endpoint - GitLab Token Not Passed

**File:** `backend/app/api/v1/scans.py:61`
**Issue:** When `provider == "gitlab"`, the access token passed to `ingest_artifacts` is `None` because line 61 only checks for GitHub:
```python
access_token = browser_session.github_access_token if provider == "github" else None
```
This means scans of private GitLab repositories will always fail silently (or return empty results) since no token is forwarded to the adapter. The repos endpoint (`repos.py:88-89`) correctly handles both providers, proving this is an oversight, not intentional.
**Fix:**
```python
access_token = (
    browser_session.github_access_token if provider == "github"
    else browser_session.gitlab_access_token
)
```

### CR-03: Module-Level `get_settings()` Call Causes Import-Time Side Effects and Test Breakage

**File:** `backend/app/api/v1/auth.py:23`
**Issue:** `_settings = get_settings()` at module level means the Settings singleton is instantiated the moment this module is imported, before the test fixture can monkeypatch environment variables. Since `get_settings()` is `@lru_cache`, once evaluated, tests that import any module touching auth will get the cached (possibly invalid) settings. Additionally, if OAuth credentials are not in the environment at import time, this could raise validation errors during test collection. The OAuth client `oauth.register(...)` calls at lines 25-40 also fire at import time with these potentially empty/incorrect credentials.
**Fix:** Defer OAuth client registration to app startup (e.g., inside `create_app` or a dependency) or use lazy initialization:
```python
def _get_oauth_client(provider: str) -> OAuth:
    settings = get_settings()
    # Register lazily on first call, or use a cached factory
    ...
```

### CR-04: No Input Validation on `source_types` in Scan Creation

**File:** `backend/app/api/v1/scans.py:37-64`, `backend/app/schemas/scan.py:13-14`
**Issue:** `ScanCreate.source_types` is typed as `list[str]` with no validation against the `SourceType` enum. An attacker can pass arbitrary strings (e.g., `["../../etc/passwd", "sql_injection"]`) which get persisted directly into the database's JSON column and logged. While they won't cause immediate code execution, they pollute data integrity and could be exploited if downstream consumers blindly trust the `source_types` field.
**Fix:** Validate against the enum in the schema:
```python
from app.vcs.adapter import SourceType

class ScanCreate(BaseModel):
    repository_url: str
    source_types: list[SourceType]  # Rejects values not in the enum
```

### CR-05: Open Redirect via `redirect_after` in OAuth Callback

**File:** `backend/app/api/v1/auth.py:104,108-109`
**Issue:** The `redirect_after` value is read from the Starlette session cookie (`request.session.pop("oauth_redirect_after", "/")`). While the current code hardcodes `"/"` in `start_oauth`, the session cookie is client-controlled (it's a signed cookie, but if the `session_secret_key` is the dev default `"dev-insecure-secret-change-in-prod"`, it can be forged in non-production environments). More critically, there's no validation that `redirect_url` is a relative path. If an attacker manages to inject a value like `https://evil.com` into the session, the redirect would send the user (with a fresh session cookie) to an attacker-controlled site.
**Fix:** Validate that the redirect target is a relative URL before using it:
```python
from urllib.parse import urlparse

def _safe_redirect(url: str) -> str:
    parsed = urlparse(url)
    if parsed.scheme or parsed.netloc:
        return "/"
    return url
```

## Warnings

### WR-01: `_is_bot_pr` Filters Human PRs with Few Changes and Zero Review Comments

**File:** `backend/app/vcs/github.py:48-49`
**Issue:** The bot-detection heuristic flags any PR with `(additions + deletions) < 10 and review_comments == 0` as a bot PR, even if authored by a human. Small but meaningful PRs (config changes, critical one-line bug fixes, architecture decision records) will be silently excluded from scan results. This contradicts the project's stated goal that "extraction precision" matters more than volume.
**Fix:** Remove the size-based heuristic from bot detection. Only filter by known bot logins. Alternatively, use a separate "trivial" classification that stores but deprioritizes these PRs rather than discarding them:
```python
def _is_bot_pr(pr_data: dict) -> bool:
    user = pr_data.get("user", {}) or {}
    login = user.get("login", "")
    return login in _BOT_AUTHOR_LOGINS or "[bot]" in login
```

### WR-02: Duplicate `ApiError` Class Defined in Two Frontend Modules

**File:** `frontend/src/api/repos.ts:16-26`, `frontend/src/api/scans.ts:8-18`
**Issue:** `ApiError` and `extractStatusCode` are defined identically in both `repos.ts` and `scans.ts`. This violates DRY and will drift over time. If error handling logic needs updating, both files must be changed in lockstep.
**Fix:** Extract into a shared module (e.g., `frontend/src/api/errors.ts`) and import from both adapters:
```typescript
// frontend/src/api/errors.ts
export class ApiError extends Error { ... }
export function extractStatusCode(error: unknown): number { ... }
```

### WR-03: Redundant `_set_session_cookie` Helper Duplicated Across Route Files

**File:** `backend/app/api/v1/repos.py:26-37`, `backend/app/api/v1/scans.py:18-29`
**Issue:** The `_set_session_cookie` helper is copy-pasted between `repos.py` and `scans.py`. Both contain identical logic. This violates DRY and makes it easy to update one without the other.
**Fix:** Move to `backend/app/api/deps.py` or a shared utility module and import from both routers.

### WR-04: `VCSConnection` Model Is Defined But Never Used

**File:** `backend/app/db/models/vcs_connection.py:1-24`
**Issue:** The `VCSConnection` model is registered in `__init__.py` and will create a database table, but it is never referenced by any service, API endpoint, or test. OAuth tokens are stored directly on the `BrowserSession` model instead. This creates schema drift: the table exists in production but serves no purpose, confusing future developers and creating unnecessary migration burden.
**Fix:** Either remove the model (if the design evolved away from it) or migrate the token-storage logic to use it as originally intended. The dual-storage design (`BrowserSession.github_access_token` AND `VCSConnection.access_token`) is contradictory.

### WR-05: Missing `completed_at` Field in `ScanRead` Schema

**File:** `backend/app/schemas/scan.py:17-25`
**Issue:** The `ScanRead` schema omits `completed_at` from the Scan ORM model. This field is set in `scan_service.ingest_artifacts` after completion. Frontend consumers have no way to know when a scan finished, which matters for display ("completed 5 min ago") and for distinguishing pending from completed scans.
**Fix:**
```python
class ScanRead(BaseModel):
    id: uuid.UUID
    repository_id: uuid.UUID
    source_types: list[str]
    status: str
    artifact_count: int
    created_at: datetime
    completed_at: datetime | None = None  # Add this field

    model_config = {"from_attributes": True}
```

### WR-06: No Rate Limiting or Abuse Protection on Probe/Scan Endpoints

**File:** `backend/app/api/v1/repos.py:54-68`, `backend/app/api/v1/scans.py:32-64`
**Issue:** The probe and scan endpoints make external HTTP requests to GitHub/GitLab APIs on every call with no rate limiting. An attacker (or even an overeager user) can trigger hundreds of concurrent probes/scans, exhausting the application's GitHub API rate limit quota and potentially causing upstream 429 errors for all users sharing the same IP/token.
**Fix:** Add per-session rate limiting (e.g., max 10 probes/minute, max 5 scans/hour per session). At minimum, validate that the same URL isn't being probed concurrently.

### WR-07: `scan_service.ingest_artifacts` Silently Continues on Fetch Failures

**File:** `backend/app/services/scan_service.py:68-72`
**Issue:** When a fetcher raises an exception, the scan still completes with `ScanStatus.COMPLETED` status. If all source types fail, the scan will show `status=completed, artifact_count=0`, which is misleading. Users have no way to know that the scan failed partially.
**Fix:** Track per-source-type failures and set `ScanStatus.FAILED` if all types fail, or introduce a `PARTIAL` status:
```python
failures = 0
for source_type in source_types:
    ...
    except Exception:
        failures += 1
        continue

if failures == len(source_types):
    scan.status = ScanStatus.FAILED
elif failures > 0:
    scan.status = "partial"  # or add to StrEnum
else:
    scan.status = ScanStatus.COMPLETED
```

### WR-08: `ProbeResult` Schema Has Contradictory Boolean Fields

**File:** `backend/app/schemas/repository.py:12-19`
**Issue:** `ProbeResult` exposes `is_public`, `is_private`, and `possibly_private` as independent booleans. These represent mutually exclusive states but nothing enforces that constraint. It's possible (through a logic bug) to return `is_public=True, is_private=True` simultaneously. A discriminated union or enum field would be safer.
**Fix:** Consider a single `access_status` enum field: `"public" | "private_accessible" | "possibly_private" | "not_found"`. At minimum, add a `@model_validator` to reject contradictory states.

### WR-09: Session Cookie Not Set on `list_session_repositories` Endpoint

**File:** `backend/app/api/v1/repos.py:40-51`
**Issue:** The `list_session_repositories_endpoint` uses `BrowserSessionDep` (which may create a new session) but never sets the `parity_session` cookie on the response. If a user hits this endpoint first (e.g., page load fetches scan history), a new session is created in the DB but the browser never receives the cookie. The next request will create yet another session, orphaning the first one.
**Fix:** Add `response: Response` parameter and call `_set_session_cookie(response, browser_session.id)` as done in the other endpoints, or better yet, handle cookie setting in the dependency itself (once) rather than in each endpoint.

## Info

### IN-01: `type: ignore[operator]` Suppresses Type Error on Dynamic Dispatch

**File:** `backend/app/services/scan_service.py:69`
**Issue:** The `# type: ignore[operator]` comment suppresses Pyright's complaint about calling a value from a `dict[str, object]`. The `fetch_map` dict's value type is `object`, which is not callable. This is a type-safety gap.
**Fix:** Type the dict values as the actual callable type:
```python
from collections.abc import Callable, Coroutine

FetchFn = Callable[[str, str, str | None], Coroutine[None, None, list[ArtifactPayload]]]
fetch_map: dict[str, FetchFn] = { ... }
```

### IN-02: `formatRelativeTime` Accepts `string` But `RepositoryRead.created_at` May Be a `Date` Object

**File:** `frontend/src/components/onboarding/scan-history-list.tsx:15`
**Issue:** `formatRelativeTime` accepts `isoDate: string`, but depending on how TanStack Query deserializes the response, `created_at` could already be a Date object (if using a custom deserializer) or remain a string. The current usage `repo.created_at` is typed as `string` by the generated types, so this works, but if generated types change to `Date` in the future, this will silently produce `NaN`.
**Fix:** Guard with `typeof` or accept `string | Date`.

### IN-03: `get_vcs_adapter` Factory Accepts `token` Parameter But Never Uses It

**File:** `backend/app/services/repo_service.py:39-45`
**Issue:** The `get_vcs_adapter` factory function accepts a `token` parameter but never passes it to the adapter constructors. The adapters are stateless (token is passed per-method), so this parameter is misleading dead code.
**Fix:** Remove the `token` parameter from the function signature:
```python
def get_vcs_adapter(provider: str) -> VCSAdapter:
```

---

_Reviewed: 2026-05-16T12:00:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: deep_
