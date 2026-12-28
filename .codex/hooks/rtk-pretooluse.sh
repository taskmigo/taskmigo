#!/usr/bin/env sh
# Use RTK's native Codex hook protocol. If RTK is only available through mise, add its
# install directory to the rewritten command's PATH because Codex runs that command in a
# separate shell process. Missing RTK or malformed output always fails open.
set -u

input=$(cat)

if command -v rtk >/dev/null 2>&1; then
  printf '%s' "$input" | rtk hook codex
  exit 0
fi

mise=$(command -v mise 2>/dev/null || echo "$HOME/.local/bin/mise")
[ -x "$mise" ] || exit 0
cd "$(dirname "$0")/../.." 2>/dev/null || exit 0
dir=$("$mise" where aqua:rtk-ai/rtk 2>/dev/null) || exit 0
[ -x "$dir/rtk" ] || exit 0
command -v python3 >/dev/null 2>&1 || exit 0

out=$(printf '%s' "$input" | "$dir/rtk" hook codex) || exit 0
[ -n "$out" ] || exit 0
printf '%s' "$out" | python3 -c '
import json, shlex, sys
try:
    d = json.load(sys.stdin)
    updated = d["hookSpecificOutput"]["updatedInput"]
except Exception:
    sys.exit(0)
updated["command"] = "export PATH=" + shlex.quote(sys.argv[1]) + ":\"$PATH\"; " + updated["command"]
print(json.dumps(d))
' "$dir"
