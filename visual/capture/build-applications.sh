#!/usr/bin/env bash
# Builds both production applications and prepares the fixtures that a visual capture needs.
set -euo pipefail

timed() {
  local label="$1"
  shift
  local started="$SECONDS" status=0
  "$@" || status=$?
  printf '%s: %ss (exit %s)\n' "$label" "$((SECONDS - started))" "$status"
  return "$status"
}

validate_fixtures() {
  timed "Visual dependency installation" pnpm --dir visual install --frozen-lockfile || return "$?"
  timed "Generate mock API types and typecheck" pnpm --dir visual run typecheck
}

started="$SECONDS"
timed "Production browser application builds" pnpm --dir client --filter @taskmigo/authorization --filter @taskmigo/web --parallel run build > "$RUNNER_TEMP/visual-build.log" 2>&1 &
build_pid=$!
validate_fixtures > "$RUNNER_TEMP/visual-fixtures.log" 2>&1 &
fixtures_pid=$!

build_status=0
fixtures_status=0
wait "$build_pid" || build_status=$?
wait "$fixtures_pid" || fixtures_status=$?
printf '::group::Production browser application builds\n'
cat "$RUNNER_TEMP/visual-build.log"
printf '::endgroup::\n'
printf '::group::Visual dependency setup and typecheck\n'
cat "$RUNNER_TEMP/visual-fixtures.log"
printf '::endgroup::\n'
printf 'Concurrent setup: %ss (build exit %s, fixtures exit %s)\n' "$((SECONDS - started))" "$build_status" "$fixtures_status"
if (( build_status != 0 || fixtures_status != 0 )); then
  exit 1
fi
