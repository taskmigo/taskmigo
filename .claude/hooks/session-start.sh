#!/usr/bin/env sh
# SessionStart: make the RTK release pinned in mise.toml available to Claude Code.
# Installs mise when it is missing (a fresh cloud container has none), installs only the
# pinned RTK with the lockfile, and exports its directory through CLAUDE_ENV_FILE so
# Bash commands find `rtk`. Failures only warn: a session must start without RTK.
set -u

MISE_BOOTSTRAP_VERSION=2026.12.16 # keep in step with min_version in mise.toml
RTK_TOOL=aqua:rtk-ai/rtk

warn() { echo "RTK setup: $1" >&2; }

cd "${CLAUDE_PROJECT_DIR:-.}" 2>/dev/null || exit 0

MISE=$(command -v mise 2>/dev/null || true)
if [ -z "$MISE" ] && [ -x "$HOME/.local/bin/mise" ]; then
  MISE="$HOME/.local/bin/mise"
fi
if [ -z "$MISE" ]; then
  if ! curl -fsSL https://mise.run | MISE_VERSION="$MISE_BOOTSTRAP_VERSION" sh >/dev/null 2>&1; then
    warn "could not install mise; RTK is disabled for this session"
    exit 0
  fi
  MISE="$HOME/.local/bin/mise"
fi

if ! "$MISE" install --locked "$RTK_TOOL" >/dev/null 2>&1; then
  warn "mise could not install the pinned RTK; RTK is disabled for this session"
  exit 0
fi

RTK_DIR=$("$MISE" where "$RTK_TOOL" 2>/dev/null || true)
if [ -n "$RTK_DIR" ] && [ -x "$RTK_DIR/rtk" ] && [ -n "${CLAUDE_ENV_FILE:-}" ]; then
  printf 'export PATH="%s:$PATH"\n' "$RTK_DIR" >>"$CLAUDE_ENV_FILE"
fi
if [ -n "${CLAUDE_ENV_FILE:-}" ]; then
  printf 'eval "$(%s hook-env -s bash)"\n' "$MISE" >>"$CLAUDE_ENV_FILE"
fi
exit 0
