#!/usr/bin/env sh
# Install the repository-pinned toolchain for Codex sessions. Codex hook processes do not
# persist shell environment changes, so project commands use `mise exec --` explicitly.
set -u

MISE_BOOTSTRAP_VERSION=2026.12.16 # keep in step with min_version in mise.toml

fail() {
  echo "Toolchain setup stopped: $1" >&2
  exit 1
}

cd "$(dirname "$0")/../.." 2>/dev/null || fail "project directory not found"

MISE=$(command -v mise 2>/dev/null || true)
if [ -z "$MISE" ] && [ -x "$HOME/.local/bin/mise" ]; then
  MISE="$HOME/.local/bin/mise"
fi
if [ -z "$MISE" ]; then
  curl -fsSL https://mise.run | MISE_VERSION="$MISE_BOOTSTRAP_VERSION" sh >/dev/null 2>&1 ||
    fail "could not install mise (mise.run unreachable?)"
  MISE="$HOME/.local/bin/mise"
  [ -x "$MISE" ] || fail "mise not found after installation"
fi

LOG=$(mktemp) || fail "could not create a log file"
if ! "$MISE" install --locked >"$LOG" 2>&1; then
  cat "$LOG" >&2
  rm -f "$LOG"
  fail "mise install --locked failed (output above)"
fi
rm -f "$LOG"

# Enable repository commit checks. Root dependencies provide commitlint.
git config core.hooksPath .githooks || echo "Git hooks not enabled" >&2
if ! log=$("$MISE" exec -- pnpm install --frozen-lockfile 2>&1); then
  printf '%s\n' "$log" >&2
  echo "Root pnpm install failed: commits are blocked until it succeeds" >&2
fi
exit 0
