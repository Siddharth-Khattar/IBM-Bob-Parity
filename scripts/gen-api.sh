#!/usr/bin/env bash
# ABOUTME: Dumps the backend's OpenAPI schema and regenerates the committed typed frontend client.
# ABOUTME: Defaults to an in-process dump so checked-in API artifacts match backend code.

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SCHEMA_DIR="${REPO_ROOT}/shared/api"
SCHEMA_PATH="${SCHEMA_DIR}/openapi.json"
BACKEND_URL="${BACKEND_URL:-http://localhost:8000}"
GEN_API_SOURCE="${GEN_API_SOURCE:-local}"

mkdir -p "${SCHEMA_DIR}"
cd "${REPO_ROOT}"

fetch_from_running_backend() {
  local target="${BACKEND_URL}/api/openapi.json"
  if curl --silent --fail --max-time 3 "${target}" -o "${SCHEMA_PATH}"; then
    echo "Fetched schema from ${target}"
    return 0
  fi
  return 1
}

dump_via_make() {
  if ! command -v make >/dev/null 2>&1; then
    echo "error: make is required for local OpenAPI generation." >&2
    return 127
  fi
  echo "Dumping schema from checked-out backend code via backend/Makefile..."
  local tmp_schema
  tmp_schema=$(mktemp)
  if make -C backend --no-print-directory openapi > "${tmp_schema}"; then
    if [[ -s "${tmp_schema}" ]]; then
      mv "${tmp_schema}" "${SCHEMA_PATH}"
      echo "Wrote schema to ${SCHEMA_PATH}"
      return 0
    else
      echo "error: make openapi returned empty output." >&2
      rm -f "${tmp_schema}"
      return 1
    fi
  else
    echo "error: make openapi failed." >&2
    rm -f "${tmp_schema}"
    return 1
  fi
}

validate_schema() {
  if [[ ! -s "${SCHEMA_PATH}" ]]; then
    echo "error: OpenAPI schema was not written to ${SCHEMA_PATH}." >&2
    return 1
  fi

  if ! command -v bun >/dev/null 2>&1; then
    echo "error: bun is required to validate the schema and generate the TypeScript client." >&2
    return 127
  fi

  SCHEMA_PATH="${SCHEMA_PATH}" bun -e '
    import { readFileSync, writeFileSync } from "node:fs";
    const schemaPath = process.env.SCHEMA_PATH;
    if (!schemaPath) throw new Error("SCHEMA_PATH env var is required");
    const schema = JSON.parse(readFileSync(schemaPath, "utf8"));
    if (!schema.openapi || !schema.paths) {
      throw new Error("schema is missing required OpenAPI fields");
    }
    writeFileSync(schemaPath, `${JSON.stringify(schema, null, 2)}\n`);
  ' || {
    echo "error: ${SCHEMA_PATH} is not a valid OpenAPI schema." >&2
    return 1
  }
}

case "${GEN_API_SOURCE}" in
  local)
    dump_via_make || {
      echo "error: could not produce an OpenAPI schema from local backend code." >&2
      exit 1
    }
    ;;
  remote)
    fetch_from_running_backend || {
      echo "error: could not fetch OpenAPI schema from ${BACKEND_URL}." >&2
      exit 1
    }
    ;;
  auto)
    if ! fetch_from_running_backend; then
      dump_via_make || {
        echo "error: could not produce an OpenAPI schema." >&2
        echo "  start the stack (\`make up\`) or install backend dependencies and run again." >&2
        exit 1
      }
    fi
    ;;
  *)
    echo "error: GEN_API_SOURCE must be one of: local, remote, auto." >&2
    exit 1
    ;;
esac

if [[ ! -d "${REPO_ROOT}/node_modules" ]]; then
  echo "error: root node_modules is missing. Run \`make install-frontend\` or \`bun install --frozen-lockfile\` from the project root." >&2
  exit 1
fi

validate_schema || {
    echo "error: could not produce an OpenAPI schema." >&2
    exit 1
}

echo "Regenerating TypeScript client..."
(cd frontend && bun run gen:api)

# The generated vendor runtime helpers under shared/api/generated/{client,core}/
# don't satisfy this repo's strict tsconfig (exactOptionalPropertyTypes,
# noUncheckedIndexedAccess). Mark only those vendor trees as @ts-nocheck so the
# typed SDK surface (sdk.gen.ts, types.gen.ts, schemas.gen.ts, index.ts) keeps
# its strict app-code gate while staying importable through the @shared alias.
echo "Marking generated vendor runtime as @ts-nocheck..."
find shared/api/generated/client shared/api/generated/core -type f -name '*.ts' | while IFS= read -r file; do
  if [[ "$(head -n1 "$file")" != "// @ts-nocheck" ]]; then
    { printf '// @ts-nocheck\n'; cat "$file"; } > "$file.tmp" && mv "$file.tmp" "$file"
  fi
done

echo "Done. Generated client is under shared/api/generated/."
