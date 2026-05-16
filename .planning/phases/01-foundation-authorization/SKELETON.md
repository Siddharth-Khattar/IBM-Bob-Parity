# Walking Skeleton — Parity-Explore

**Phase:** 1
**Generated:** 2026-05-16

## Capability Proven End-to-End

A developer pastes a public GitHub repository URL into the onboarding page, selects source types, and clicks Start Scan — the system validates the URL, fetches raw artifacts via the GitHub API, and persists them as structured rows in PostgreSQL, all without requiring account creation.

## Architectural Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Frontend framework | React 19 + Vite + TypeScript (strict) | Scaffold already in place; React 19 concurrent features, Vite for fast local HMR, TypeScript strict mode enforced via biome + tsc |
| UI primitive system | shadcn-style components + Tailwind v4 + Radix UI | Scaffold already established; accessible, composable, and design-token-driven without a third-party component library runtime |
| Backend framework | FastAPI + Pydantic v2 + SQLAlchemy 2.0 async | Scaffold already in place; async-native, Pydantic v2 for typed settings and DTOs, SQLAlchemy Mapped[] annotations for type-safe ORM |
| Database | PostgreSQL 18 (Cloud SQL / Docker Compose) + asyncpg driver | Already in docker-compose; JSONB for artifact payloads (per D-16), pgvector groundwork for Phase 6, pg_trgm for Phase 4 full-text search |
| API contract boundary | Generated OpenAPI via make gen-api → shared/api/generated/ | Frontend never imports backend types directly; SDK regenerated on every backend change; Biome rejects direct generated imports from pages |
| Session model | Anonymous database-backed sessions (no user accounts) | httpOnly parity_session cookie → BrowserSession PostgreSQL row; OAuth tokens stored in session row, never in cookies. Aligns with D-08 |
| OAuth provider support | Authlib 1.7.2 Starlette client | 119M/month PyPI downloads, handles PKCE + state + CSRF natively; GitHub scope: "repo", GitLab scope: "read_api" |
| VCS abstraction | Python Protocol structural typing | No ABC inheritance; VCSAdapter Protocol + SourceType StrEnum + ArtifactPayload dataclass; extraction pipeline never references github.com or gitlab.com URLs |
| Artifact storage | SourceArtifact ORM model with JSONB payload | Common typed columns (provider, type, external_id, url, content_hash, fetch_status) + MutableDict.as_mutable(JSONB) for provider-specific content shapes (D-16) |
| Deployment target (local) | docker-compose up db + make run + bun run dev | Full stack runs locally with a single database service; Cloud Run + Cloud SQL defined in infra/terraform for production |
| Directory layout (backend) | backend/app/{api/v1, db/models, schemas, services, vcs} | Layered architecture: routers → services → models; VCS adapters in backend/app/vcs/ as a separate package; no business logic in routers |
| Directory layout (frontend) | frontend/src/{pages, components/onboarding, components/ui, api, app} | Pages at top level; feature components in named subdirectory (onboarding/); stable API adapters in api/; primitives in components/ui/ |

## Stack Touched in Phase 1

- [x] Project scaffold (framework, build, lint, test runner) — existing scaffold extended, not replaced
- [x] Routing — / route replaced with OnboardingPage; /api/v1/repos/probe, /api/v1/scans, /api/v1/auth/{provider}/start+callback added
- [x] Database — BrowserSession, Repository, VCSConnection, SourceArtifact tables created via Alembic migration; real writes in scan ingestion, real reads in scan history
- [x] UI — URL input form with Zod validation, source type toggle card grid, Start Scan button, scan history list — all wired to real API endpoints
- [x] Deployment — `docker-compose up db && make migrate && make run` exercises the full backend + database stack; `bun run dev` connects the SPA to the backend

## Out of Scope (Deferred to Later Slices)

- Scan execution progress streaming (SSE) — Phase 2
- Bounded scan configuration (depth controls, source-specific limits UI) — Phase 2
- Memory extraction pipeline — Phase 3
- Memory browsing, curation, deduplication UI — Phase 4
- Multi-tab dashboard (Repository Overview, Memory Browser, Decision Timeline) — Phase 5
- Agent orchestration DAG view — Phase 5
- Architecture diagram generation — Phase 6
- Incremental scan cursors — Phase 6
- pgvector semantic search — v2 backlog
- Enterprise RBAC / SSO — explicitly out of scope (see REQUIREMENTS.md Out of Scope)
- Browser-local PAT handling — explicitly out of scope
- User account creation or login flows — not in this product
- Source types beyond PRs/MRs and commits in adapter implementations (issues, wiki, pipelines fetch stubs return []) — full implementation in later phases when those source types reach extraction

## Subsequent Slice Plan

Each later phase adds one vertical slice on top of this skeleton without altering the architectural decisions above:

- Phase 2: User initiates a bounded scan and observes real-time progress via SSE — adds scan job lifecycle, event streaming, and live progress UI
- Phase 3: System extracts typed memories from ingested artifacts via specialist AI agents — adds extraction pipeline, confidence scoring, source health validation
- Phase 4: User manages, deduplicates, curates, and searches their extracted memories — adds memory reconciliation, inline curation actions, full-text search
- Phase 5: User browses a multi-tab dashboard and watches live agent orchestration — adds dashboard tabs, memory browser, decision timeline, agent DAG view
- Phase 6: System generates validated Mermaid architecture diagrams and supports incremental scanning — adds diagram compilation, clickable nodes, scan cursor tracking
