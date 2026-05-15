#!/usr/bin/env bash
# ABOUTME: Initializes fresh copies of the template with project-specific identity values.
# ABOUTME: Performs narrow known-safe edits and prints an audit scan for anything left to review.

set -euo pipefail

usage() {
  cat >&2 <<'EOF'
Usage:
  scripts/init-project.sh [--apply] <project_slug> [project_title]

Examples:
  scripts/init-project.sh parity "Parity"
  scripts/init-project.sh --apply parity "Parity"
  scripts/init-project.sh --apply my-project "My Project"

Run this after copying the template into a new folder and before the first
project commit. The script defaults to dry-run mode. It updates known project
identity surfaces only: docs title, package names, compose/deploy names,
Terraform app_name defaults, and local Postgres defaults.

It intentionally does not rename the backend Python package `app`, APP_* runtime
environment variables, lockfiles, PRD.md, the generated TypeScript client,
ignored local files, or external GitHub/GCP resources.

project_title is inserted into several code and config string literals, so keep
it plain ASCII: letters, numbers, spaces, dots, underscores, and hyphens.
EOF
}

apply=false
while [[ "${1:-}" == --* ]]; do
  case "$1" in
    --apply)
      apply=true
      shift
      ;;
    -h | --help)
      usage
      exit 0
      ;;
    *)
      usage
      exit 2
      ;;
  esac
done

if [[ -z "${1:-}" || -n "${3:-}" ]]; then
  usage
  exit 2
fi

project_slug="$1"
project_title="${2:-}"

if [[ ! "${project_slug}" =~ ^[a-z][a-z0-9-]*$ ]]; then
  echo "error: project_slug must start with a lowercase letter and contain only lowercase letters, digits, or -." >&2
  exit 2
fi

if [[ -z "${project_title}" ]]; then
  project_title="$(printf "%s\n" "${project_slug}" | tr '-' ' ' | awk '{ for (i = 1; i <= NF; i++) $i = toupper(substr($i, 1, 1)) substr($i, 2); print }')"
fi

if [[ "${project_title}" == *$'\n'* ]]; then
  echo "error: project_title must be a single line." >&2
  exit 2
fi

if [[ ! "${project_title}" =~ ^[A-Za-z0-9][A-Za-z0-9\ ._-]*$ ]]; then
  echo "error: project_title must contain only letters, numbers, spaces, dots, underscores, or hyphens." >&2
  exit 2
fi

project_db_name="${project_slug//-/_}"
repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
cd "${repo_root}"

candidate_files=(
  ".env.example"
  "Makefile"
  "package.json"
  "README.md"
  "docs/REPO.md"
  "backend/README.md"
  "backend/Makefile"
  "backend/app/config.py"
  "backend/app/main.py"
  "backend/pyproject.toml"
  "backend/tests/test_health.py"
  "docker-bake.hcl"
  "docker-compose.yml"
  ".github/workflows/deploy.yml"
  "frontend/index.html"
  "frontend/package.json"
  "frontend/src/pages/landing-page.tsx"
  "shared/package.json"
  "infra/terraform/README.md"
  "infra/terraform/terraform.tfvars.example"
  "infra/terraform/variables.tf"
)

transform_file() {
  local source_file="$1"
  local target_file="$2"

  PROJECT_SLUG="${project_slug}" PROJECT_TITLE="${project_title}" PROJECT_DB_NAME="${project_db_name}" perl -0pe '
    my $slug = $ENV{"PROJECT_SLUG"};
    my $title = $ENV{"PROJECT_TITLE"};
    my $db = $ENV{"PROJECT_DB_NAME"};
    my $db_password = "${db}_dev";

    s/Project-Template/${title}/g;
    s/project-template/${slug}/g;
    s/\bapp-backend\b/${slug}-backend/g;
    s/\bapp-frontend\b/${slug}-frontend/g;
    s/^name: app$/name: ${slug}/mg;
    s/COMPOSE_PROJECT \?= app/COMPOSE_PROJECT ?= ${slug}/g;
    s/(POSTGRES_DB\s*\?=\s*)app/${1}${db}/g;
    s/(POSTGRES_USER\s*\?=\s*)app/${1}${db}/g;
    s/(POSTGRES_PASSWORD\s*\?=\s*)app_dev/${1}${db_password}/g;
    s/app_name\s*=\s*"app"/app_name    = "${slug}"/g;
    s/(variable\s+"app_name"\s+\{[^}]*?default)(\s*=\s*)"app"/${1}${2}"${slug}"/sg;
    s/(variable\s+"APP_NAME"\s+\{[^}]*?default)(\s*=\s*)"app"/${1}${2}"${slug}"/sg;
    s/\(default: app\)/(default: ${slug})/g;
    s/--body "app"/--body "${slug}"/g;
    s#https://app\.example\.com#https://${slug}.example.com#g;
    s#us-docker\.pkg\.dev/project/app#us-docker.pkg.dev/project/${slug}#g;

    s/POSTGRES_DB=app/POSTGRES_DB=${db}/g;
    s/POSTGRES_USER=app/POSTGRES_USER=${db}/g;
    s/POSTGRES_PASSWORD=app_dev/POSTGRES_PASSWORD=${db_password}/g;
    s/POSTGRES_DB:-app/POSTGRES_DB:-${db}/g;
    s/POSTGRES_USER:-app/POSTGRES_USER:-${db}/g;
    s/POSTGRES_PASSWORD:-app_dev/POSTGRES_PASSWORD:-${db_password}/g;
    s#postgresql\+asyncpg://app:app_dev\@db:5432/app#postgresql+asyncpg://${db}:${db_password}\@db:5432/${db}#g;
    s#postgresql\+asyncpg://app:app_dev\@127\.0\.0\.1:5432/app#postgresql+asyncpg://${db}:${db_password}\@127.0.0.1:5432/${db}#g;
  ' "${source_file}" > "${target_file}"
}

changed_files=()
for file in "${candidate_files[@]}"; do
  if [[ ! -f "${file}" ]]; then
    continue
  fi

  tmp_file="$(mktemp)"
  transform_file "${file}" "${tmp_file}"
  if ! cmp -s "${file}" "${tmp_file}"; then
    changed_files+=("${file}")
  fi
  rm -f "${tmp_file}"
done

run_audit() {
  local pattern='Project-Template|project-template|(^|[^[:alnum:]_-])app-backend([^[:alnum:]_-]|$)|(^|[^[:alnum:]_-])app-frontend([^[:alnum:]_-]|$)|^name: app$|app_name[[:space:]]*=[[:space:]]*"app"|default[[:space:]]*=[[:space:]]*"app"|\(default: app\)|POSTGRES_DB=app|POSTGRES_USER=app|POSTGRES_PASSWORD=app_dev|POSTGRES_DB:-app|POSTGRES_USER:-app|POSTGRES_PASSWORD:-app_dev|POSTGRES_DB[[:space:]]*\?=[[:space:]]*app|POSTGRES_USER[[:space:]]*\?=[[:space:]]*app|POSTGRES_PASSWORD[[:space:]]*\?=[[:space:]]*app_dev|postgresql\+asyncpg://app:app_dev@db:5432/app|postgresql\+asyncpg://app:app_dev@127\.0\.0\.1:5432/app|--body "app"|us-docker\.pkg\.dev/project/app'

  if ! command -v rg >/dev/null 2>&1; then
    printf "Audit skipped: ripgrep (rg) is not installed.\n"
    return
  fi

  rg --hidden -n "${pattern}" . \
    --glob '!PRD.md' \
    --glob '!backend/uv.lock' \
    --glob '!bun.lock' \
    --glob '!scripts/init-project.sh' \
    --glob '!shared/api/openapi.json' \
    --glob '!shared/api/generated/**' \
    --glob '!frontend/dist/**' \
    --glob '!**/node_modules/**' \
    --glob '!**/.venv/**' \
    --glob '!**/.terraform/**' \
    --glob '!**/.git/**' || true
}

if [[ "${#changed_files[@]}" -eq 0 ]]; then
  echo "No supported template identity values were found."
  echo
  echo "Audit scan:"
  run_audit
  exit 0
fi

if [[ "${apply}" != true ]]; then
  printf "Dry run for project '%s' (%s). These files would be updated:\n" "${project_slug}" "${project_title}"
  printf "  %s\n" "${changed_files[@]}"
  printf "\nRun with --apply to rewrite them.\n"
  exit 0
fi

for file in "${changed_files[@]}"; do
  tmp_file="$(mktemp)"
  transform_file "${file}" "${tmp_file}"
  mv "${tmp_file}" "${file}"
done

printf "Updated %s file(s) for project '%s' (%s).\n" "${#changed_files[@]}" "${project_slug}" "${project_title}"

cp .env.example .env
printf "Regenerated local .env from .env.example after applying project identity edits.\n"

current_dir="$(basename "${repo_root}")"
if [[ "${current_dir}" != "${project_slug}" ]]; then
  printf "Note: current folder is '%s'. Rename the folder manually if you want it to match '%s'.\n" "${current_dir}" "${project_slug}"
fi

printf "\nRemaining supported identity matches to review:\n"
run_audit

printf "\nNext steps: refresh lockfiles if package names changed, run \`git init && make install-hooks\`, run make precommit, then make your first project commit.\n"
