# Phase 1: Foundation & Authorization - Context

**Gathered:** 2026-05-16
**Status:** Ready for planning

<domain>
## Phase Boundary

Users can provide a public or private repository URL through a single input field, authenticate via GitHub or GitLab OAuth when private access is needed, select which source types to scan using visual icon-card toggles, and the system durably persists raw source artifacts in PostgreSQL ready for extraction. This phase also establishes the anonymous session model (database-backed, no user accounts) and the provider-neutral VCS adapter layer. The system is scoped for demo-scale repositories (~150 commits, ~200 PRs) and optimizes for scanning speed and accurate analysis over deep or extensive processing.

</domain>

<decisions>
## Implementation Decisions

### Repository Onboarding Flow
- **D-01:** Single input field for repository URL entry. Paste a URL, hit enter, system auto-detects provider (GitHub/GitLab) and validates.
- **D-02:** Inline real-time validation as the user types or pastes. Show validation status (format, provider detection, accessibility) inline below the input field with clear iconography.
- **D-03:** After URL validates, the form expands on the same page to reveal source type selection and a "Start Scan" button. No page navigation or panel transitions.
- **D-04:** Show scan history when the user returns. List of previously scanned repos (stored server-side, tied to browser session) displayed alongside the URL input.

### OAuth Trigger and Session Design
- **D-05:** Auto-detect private repos and prompt inline. System probes the URL, detects inaccessibility (403/404), then shows an inline message with a "Connect GitHub" or "Connect GitLab" button within the form.
- **D-06:** After OAuth completes, return to the form with URL pre-filled and auto-proceed to source type selection. No extra click needed.
- **D-07:** Independent OAuth connections per provider. GitHub and GitLab each have their own separate OAuth flow. No unified connection hub.
- **D-08:** Database-backed sessions. Server creates a session record in PostgreSQL on first visit, sets an httpOnly session cookie. OAuth tokens stored in the session row. Aligns with the database-first durability principle.

### Source Type Selection UX
- **D-09:** All source types selected by default (code, PRs/MRs, reviews, issues, commits, docs/wiki, pipelines). User deselects what they don't want.
- **D-10:** Visual icon cards with toggle switches for each source type. Card grid layout with icon, name, and toggle.
- **D-11:** Show estimated artifact counts before scanning by probing the repo API (e.g., "PRs: ~142, Issues: ~89"). Adds a brief delay but helps users understand scan scope.
- **D-12:** Source type selections are re-configurable after the first scan. Users can return and toggle additional types on/off for future scans. Already-fetched artifacts remain.

### Artifact Content Depth
- **D-13:** Full content for Pull/Merge Requests: title, body, diff patches, all review comments, review verdicts, and linked issues.
- **D-14:** Source code stored as file tree + metadata only (directory structure, file names, sizes, languages). No actual file contents.
- **D-15:** Tiered content depth by artifact type: Issues get full content (title + body + all comments). Commits get full content (message + diff stats, not full diffs). Wiki/docs get full page content. Pipelines get metadata + status only.
- **D-16:** JSONB payload for artifact content storage. Common columns (provider, type, external_id, url, timestamps, content_hash) as typed relational columns. Actual content as a JSONB blob since each artifact type has a different content shape.

### Scale and Processing Strategy
- **D-17:** Demo-scale target: ~150 commits, ~200 PRs/MRs per repository. No scan budgeting, sharding, or large-scale rate limit handling needed at this scale.
- **D-18:** Pre-extraction filtering at the VCS adapter layer. Before content reaches the extraction pipeline, filter out: bot-authored comments (Dependabot, Renovate, CI bots), trivial PRs with fewer than 10 changed lines and no discussion, and auto-generated files in diffs (lockfiles, generated code). This filtering belongs in the provider adapter, not the extraction agents.
- **D-19:** Curated LLM input over raw dumps. Extraction agents receive discussion threads, metadata, and diff stats rather than full raw diffs. Decision signal lives in PR conversations and issue discussions, not in code changes. Full diffs are unnecessary for memory extraction.
- **D-20:** Optimize for scanning speed and quick accurate analysis. A complete scan of a demo-scale repo should feel fast (seconds to low minutes, not hours). Accuracy matters more than exhaustive coverage.
- **D-21:** Recency-biased default scan depth. First pass analyzes the last ~20 PRs/MRs and last ~30 commits rather than the full repository history. Recent activity carries the highest decision signal and keeps initial scans fast. Deeper historical analysis is available on demand but not the default.

### Claude's Discretion
No areas were deferred to Claude's discretion. All decisions were made explicitly.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project Context
- `.planning/PROJECT.md` - Project vision, constraints, and key decisions
- `.planning/REQUIREMENTS.md` - VCS-01 through VCS-05 and SCAN-01 requirements for this phase
- `.planning/ROADMAP.md` - Phase 1 success criteria and dependency ordering

### Existing Scaffold
- `backend/app/db/session.py` - Async SQLAlchemy engine/session lifecycle (reuse for session and artifact persistence)
- `backend/app/db/base.py` - ORM declarative base and naming conventions (extend for new models)
- `backend/app/api/v1/router.py` - Empty API v1 router (mount new feature routers here)
- `backend/app/db/models/__init__.py` - Model registry for Alembic (re-export all new models)
- `backend/app/config.py` - Pydantic settings with APP_* variables (extend for OAuth config)
- `backend/app/api/deps.py` - DbSession dependency (reuse for all new endpoints)
- `frontend/src/app/router.tsx` - Frontend route registration (add onboarding route)
- `frontend/src/components/ui/` - shadcn UI primitives (use for form components)

### Architecture Guidance
- `.planning/codebase/ARCHITECTURE.md` - Intended feature addition flow (models -> schemas -> services -> routers -> gen-api -> frontend)
- `.planning/codebase/INTEGRATIONS.md` - Current integration state (no auth exists, extend from scratch)

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `backend/app/db/session.py`: Async engine lifecycle, session dependency, commit/rollback contract. Extend for new domain models.
- `backend/app/db/base.py`: SQLAlchemy declarative Base with naming convention. All new models inherit from this.
- `backend/app/config.py`: Pydantic settings with validators. Add OAuth client ID/secret, session secret key here.
- `frontend/src/components/ui/`: shadcn-derived Button, Sidebar, and other primitives. Use for the onboarding form.
- `frontend/src/lib/query-client.ts`: TanStack Query client for server state management.
- `frontend/src/api/items.ts`: API adapter pattern to follow (wrap generated SDK calls in stable adapters).

### Established Patterns
- App factory with injectable settings (`create_app(settings)`) for testability
- One transaction boundary per request (commit on success, rollback on exception)
- Thin routers -> service functions -> models layering
- Generated OpenAPI contract consumed through `frontend/src/api/` adapters
- `APP_*` env vars for backend configuration through Pydantic settings

### Integration Points
- `backend/app/api/v1/router.py` - Mount repository, session, and OAuth routers
- `backend/app/db/models/__init__.py` - Register Session, Repository, VCSConnection, SourceArtifact models
- `backend/app/db/migrations/versions/` - Generate Alembic migrations for all new tables
- `frontend/src/app/router.tsx` - Add onboarding/scan route
- `shared/api/openapi.json` - Regenerate after backend routes are implemented
- `docker-compose.yml` - PostgreSQL 18 already configured for local development

</code_context>

<specifics>
## Specific Ideas

- Onboarding should feel like Vercel's import flow: paste URL, system does the rest
- Icon cards for source types should feel premium, not like a plain checkbox list
- Estimated artifact counts give users confidence about what they're about to scan
- Scan history creates stickiness: returning users see their repos without having to re-enter URLs
- Demo needs to be reliable above all: a scan that finishes quickly and produces accurate, well-sourced memories is better than one that tries to process everything
- Pre-filtering bot noise and trivial PRs is the highest-value optimization since it reduces LLM cost while improving extraction signal quality

</specifics>

<deferred>
## Deferred Ideas

None - discussion stayed within phase scope

</deferred>

---

*Phase: 1-Foundation & Authorization*
*Context gathered: 2026-05-16*
