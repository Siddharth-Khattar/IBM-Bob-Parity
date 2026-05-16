# Frontend

React 19 SPA (Vite 8, Bun, Biome, Tailwind v4, shadcn, React Router v7). Stack overview and quickstart: repo root [README.md](../README.md).

## Role in the monorepo

| Concern | Location |
| ------- | -------- |
| Routes, providers, error boundaries | `src/app/` |
| Pages | `src/pages/` |
| UI primitives (shadcn) | `src/components/ui/` |
| Layout shell | `src/components/layout/` |
| API adapters (stable names over generated SDK) | `src/api/` |
| Env validation | `src/config/env.ts` |
| Generated types/client | `../shared/api/generated/` (do not import from pages directly; use `src/api/`) |

When you add HTTP APIs, put a thin adapter in `src/api/<feature>.ts` so pages do not import `../shared/api/generated/` directly. See [docs/REPO.md](../docs/REPO.md) for the full model-to-page checklist.

## Install and run

Dependencies install from the **repo root** Bun workspace (`frontend` + `shared`):

```sh
# From repo root
make install
make env
make up-build           # full stack; open http://localhost:5173

# Frontend only (host)
make -C frontend install   # runs root bun install
make db-up                 # if you need the API
make -C frontend dev       # Vite on :5173
```

Inside Compose dev, Vite proxies `/api/*` to the backend (`vite.config.ts`, `VITE_API_PROXY_TARGET` in `.env.example`).

## Environment

| Variable | Purpose |
| -------- | ------- |
| `VITE_API_BASE_URL` | Browser API origin. Empty in dev (use Vite proxy). Set to backend root URL (no `/api` suffix) for production builds. |
| `VITE_API_PROXY_TARGET` | Dev proxy target (Compose: `http://backend:8000`) |
| `VITE_LOG_LEVEL` | Optional client log level |
| `FRONTEND_PORT` | Host port mapped to Vite in Compose (default `5173`) |

Configured in `src/main.tsx` via `apiClient.setConfig` and validated in `src/config/env.ts`.

## Path aliases

- `@/*` → `src/*` (`tsconfig.paths.json`)
- `@shared/*` → `../shared/*` (generated SDK and schema)

Workspace package `@Parity/shared` in `package.json` links the shared workspace; application code typically imports via `@shared/api/...`.

## Daily commands

```sh
make -C frontend help
make -C frontend dev
make -C frontend test
make -C frontend lint
make -C frontend typecheck
make -C frontend build
```

After backend API changes: `make gen-api` from repo root (updates `shared/api/`).

## Commit gate

Root `make precommit` includes frontend `fmt-check`, `lint`, `typecheck`, and `test`. See [docs/TROUBLESHOOTING.md](../docs/TROUBLESHOOTING.md).
