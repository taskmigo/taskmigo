#!/usr/bin/env bash
# Install the AI-DLC release pinned in .aidlc-version after verifying its provenance.
# Safe to re-run: exits at once when the pinned version is already installed.
set -euo pipefail

root=$(git rev-parse --show-toplevel)
version=$(cat "$root/.aidlc-version")
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "Invalid .aidlc-version: $version" >&2; exit 1; }
tag="v$version"
export PATH="$HOME/.local/bin:$PATH"

if command -v aidlc >/dev/null 2>&1 && [ "$(aidlc --version | awk '{print $2}')" = "$version" ]; then
  echo "AI-DLC $version is already installed."
  exit 0
fi

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
gh release download "$tag" --repo awslabs/aidlc-workflows --dir "$tmp" \
  --pattern install.sh --pattern aidlc-release.intoto.jsonl
gh attestation verify "$tmp/install.sh" \
  --bundle "$tmp/aidlc-release.intoto.jsonl" \
  --repo awslabs/aidlc-workflows \
  --signer-workflow awslabs/aidlc-workflows/.github/workflows/release.yml \
  --hostname github.com --source-ref "refs/tags/$tag"

# A disposable container with only root needs the upstream flag; normal accounts never do.
flags=()
if [ "$(id -u)" = 0 ] && [ -z "${SUDO_USER:-}" ]; then flags+=(--allow-root); fi
(unset GH_TOKEN GITHUB_TOKEN; sh "$tmp/install.sh" --version "$version" --quiet --yes "${flags[@]}")

if [ -n "${GITHUB_PATH:-}" ]; then echo "$HOME/.local/bin" >> "$GITHUB_PATH"; fi
echo "Installed AI-DLC $version. Ensure $HOME/.local/bin is on PATH."
