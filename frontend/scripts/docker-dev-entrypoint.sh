#!/usr/bin/env sh
# ABOUTME: Keeps the Docker dev container's node_modules volume aligned with the lockfile.
# ABOUTME: Starts Vite only after dependencies are installed for the mounted frontend source.

set -eu

fingerprint_file="node_modules/.app-dependency-fingerprint"

current_fingerprint="$(
  bun --print "
    const { createHash } = await import('node:crypto');
    const { readFileSync } = await import('node:fs');
    const hash = createHash('sha256');
    for (const fileName of ['package.json', 'bun.lock', 'frontend/package.json', 'shared/package.json']) {
      hash.update(fileName);
      hash.update('\\0');
      hash.update(readFileSync(fileName));
      hash.update('\\0');
    }
    console.log(hash.digest('hex'));
  "
)"

installed_fingerprint=""

if [ -f "$fingerprint_file" ]; then
  installed_fingerprint="$(cat "$fingerprint_file")"
fi

install_workspace_dependencies() {
  bun install --frozen-lockfile
  printf "%s\n" "$current_fingerprint" > "$fingerprint_file"
}

if [ "$installed_fingerprint" != "$current_fingerprint" ]; then
  install_workspace_dependencies
fi

# Bun workspace packages are symlinked through the root node_modules tree. If the tree
# is missing (interrupted install or stale volume), reinstall once before starting Vite.
if [ ! -d "node_modules/.bun" ] || [ ! -d "frontend/node_modules" ]; then
  echo "Workspace dependency tree is incomplete; reinstalling with frozen lockfile."
  rm -f "$fingerprint_file"
  install_workspace_dependencies
fi

if [ "$#" -eq 0 ]; then
  set -- bun run --cwd frontend dev -- --host 0.0.0.0 --port 5173
fi

exec "$@"
