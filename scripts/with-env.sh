#!/usr/bin/env bash
# ABOUTME: Sources the repo-root .env (if present) into the environment, then exec's the rest of argv.
# ABOUTME: Lets Makefiles consume .env without using `-include`, which trips on quoted/spaced/`#` values.

set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
env_file="${repo_root}/.env"

if [ -f "${env_file}" ]; then
    set -a
    # shellcheck disable=SC1090
    . "${env_file}"
    set +a
fi

exec "$@"
