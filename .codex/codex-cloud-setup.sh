#!/usr/bin/env bash
# Paste this file's contents into the Codex Cloud environment setup script.
# The Taskmigo checkout must be available in the setup script's current workspace.
set -euo pipefail

repo_root="${TASKMIGO_REPO_DIR:-$PWD}"
if [[ ! -f "$repo_root/mise.toml" && -f "$PWD/taskmigo/mise.toml" ]]; then
  repo_root="$PWD/taskmigo"
fi
if [[ ! -f "$repo_root/mise.toml" ]]; then
  echo "Taskmigo mise.toml not found. Set TASKMIGO_REPO_DIR to the checkout path." >&2
  exit 1
fi
repo_root="$(cd "$repo_root" && pwd)"

mise_bootstrap_version="$(sed -n 's/^min_version = "\([^"]*\)"/\1/p' "$repo_root/mise.toml")"
if [[ -z "$mise_bootstrap_version" ]]; then
  echo "Could not read min_version from $repo_root/mise.toml" >&2
  exit 1
fi

mise="$(command -v mise 2>/dev/null || true)"
if [[ -z "$mise" && -x "$HOME/.local/bin/mise" ]]; then
  mise="$HOME/.local/bin/mise"
fi
if [[ -z "$mise" ]]; then
  curl -fsSL https://mise.run | MISE_VERSION="$mise_bootstrap_version" sh
  mise="$HOME/.local/bin/mise"
  [[ -x "$mise" ]] || { echo "mise install failed" >&2; exit 1; }
fi

# Keep mise available in shells started after the setup script exits.
export PATH="$HOME/.local/bin:$PATH"
for shell_file in "$HOME/.profile" "$HOME/.bashrc"; do
  if ! grep -Fqx 'export PATH="$HOME/.local/bin:$PATH"' "$shell_file" 2>/dev/null; then
    printf '\nexport PATH="$HOME/.local/bin:$PATH"\n' >>"$shell_file"
  fi
done

cd "$repo_root"
"$mise" trust
"$mise" install --locked
"$mise" exec -- pnpm install --frozen-lockfile
git config core.hooksPath .githooks
"$mise" exec -- rtk --version

echo "Taskmigo tools installed. In Codex Cloud, use: mise exec -- rtk <command>"
echo "Codex Cloud does not load project PreToolUse hooks, so RTK wrapping is explicit."
