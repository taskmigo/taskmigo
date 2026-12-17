#!/usr/bin/env bash
# Install the RTK (Rust Token Killer) release pinned in .rtk-version, Apache-2.0 "oss" edition only.
# The archive is checked against the SHA-256 in the same release's checksums.txt (upstream publishes no signature).
# Safe to re-run: exits at once when the pinned version is already installed.
set -euo pipefail

root=$(git rev-parse --show-toplevel)
tag=$(tr -d '[:space:]' < "$root/.rtk-version")
[[ "$tag" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "Invalid .rtk-version: $tag" >&2; exit 1; }
install_dir="${RTK_INSTALL_DIR:-$HOME/.local/bin}"
export PATH="$install_dir:$PATH"

if command -v rtk >/dev/null 2>&1 && [ "$(rtk --version | awk '{print $2}')" = "${tag#v}" ]; then
  echo "RTK ${tag#v} is already installed."
  exit 0
fi

case "$(uname -s)-$(uname -m)" in
  Linux-x86_64) target=x86_64-unknown-linux-musl ;;
  Linux-aarch64 | Linux-arm64) target=aarch64-unknown-linux-musl ;;
  Darwin-x86_64) target=x86_64-apple-darwin ;;
  Darwin-arm64) target=aarch64-apple-darwin ;;
  *) echo "Unsupported platform: $(uname -s) $(uname -m)" >&2; exit 1 ;;
esac
asset="rtk-oss-$target.tar.gz"
base="https://github.com/rtk-ai/rtk/releases/download/$tag"

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
curl -fsSL "$base/checksums.txt" -o "$tmp/checksums.txt"
curl -fsSL "$base/$asset" -o "$tmp/$asset"
expected=$(awk -v a="$asset" '$2 == a {print $1}' "$tmp/checksums.txt")
[ -n "$expected" ] || { echo "No checksum for $asset in $tag" >&2; exit 1; }
if command -v sha256sum >/dev/null 2>&1; then actual=$(sha256sum "$tmp/$asset" | awk '{print $1}'); else actual=$(shasum -a 256 "$tmp/$asset" | awk '{print $1}'); fi
[ "$expected" = "$actual" ] || { echo "Checksum mismatch for $asset" >&2; exit 1; }
if tar -tzf "$tmp/$asset" | grep -qE '^/|(^|/)\.\.(/|$)'; then echo "Unsafe archive paths in $asset" >&2; exit 1; fi

tar -xzf "$tmp/$asset" -C "$tmp" rtk
mkdir -p "$install_dir"
mv "$tmp/rtk" "$install_dir/rtk"
chmod +x "$install_dir/rtk"
[ "$("$install_dir/rtk" --version | awk '{print $2}')" = "${tag#v}" ] || { echo "Installed RTK does not report ${tag#v}" >&2; exit 1; }

if [ -n "${GITHUB_PATH:-}" ]; then echo "$install_dir" >> "$GITHUB_PATH"; fi
echo "Installed RTK ${tag#v} (oss). Ensure $install_dir is on PATH."
