# Shared API package

Bun workspace member that holds the **committed API contract** and **generated TypeScript client** for the frontend. The backend does not import this tree; it owns the HTTP API and emits OpenAPI.

```
shared/api/
  openapi.json      # dumped from FastAPI
  generated/        # @hey-api/openapi-ts output (do not edit by hand)
```

Package name: `@parity/shared` (`package.json`). After `scripts/init-project.sh`, the scope may change; imports in the app often use the `@shared/*` path alias (see `frontend/tsconfig.paths.json`).

## Workflow

```mermaid
flowchart LR
  backend["backend FastAPI"]
  openapi["shared/api/openapi.json"]
  generated["shared/api/generated/"]
  adapters["frontend/src/api/*"]

  backend -->|make gen-api| openapi
  openapi -->|openapi-ts| generated
  generated --> adapters
```

| Step | Command / detail |
| ---- | ---------------- |
| Regenerate | `make gen-api` (repo root) → `scripts/gen-api.sh` |
| CI / hook check | `make gen-api-check` — regen then `git diff --exit-code -- shared/api` |
| Generator config | `frontend/openapi-ts.config.ts` |
| Default source | `GEN_API_SOURCE=local` (dump via `make -C backend openapi`) |

Commit changes to both `openapi.json` and `generated/` whenever backend routes or schemas change.

## Safe boundaries

- **Do not edit** `shared/api/generated/**` except by regenerating.
- **Do edit** thin adapters in `frontend/src/api/` for stable names and app-specific behavior.
- `gen-api.sh` adds `// @ts-nocheck` only under `generated/client/` and `generated/core/`; SDK/types remain under strict TypeScript checks.

## Prerequisites

- Root `bun install` (script requires `node_modules` at repo root)
- Backend `uv sync` for local OpenAPI dump
- Optional: `GEN_API_SOURCE=remote` with a running backend — see [docs/TROUBLESHOOTING.md](../docs/TROUBLESHOOTING.md)

Full stack and agent-oriented rules: [README.md](../README.md), [docs/REPO.md](../REPO.md).
