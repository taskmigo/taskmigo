#!/usr/bin/env sh
# PreToolUse (Bash): hand the command to RTK, which answers with a rewritten command or
# nothing. When RTK is on PATH, the hook uses it directly. Otherwise it uses the pinned mise
# install and prefixes the rewritten command with an export of that directory, because the
# command runs in Claude Code's Bash shell, which may lack the SessionStart PATH export.
# Any missing piece passes the command through unchanged: RTK never blocks a command.
set -u

input=$(cat)

if command -v rtk >/dev/null 2>&1; then
  printf '%s' "$input" | rtk hook claude
  exit 0
fi

mise=$(command -v mise 2>/dev/null || echo "$HOME/.local/bin/mise")
[ -x "$mise" ] || exit 0
dir=$(cd "${CLAUDE_PROJECT_DIR:-.}" 2>/dev/null && "$mise" where aqua:rtk-ai/rtk 2>/dev/null) || exit 0
[ -x "$dir/rtk" ] || exit 0
command -v python3 >/dev/null 2>&1 || exit 0

out=$(printf '%s' "$input" | "$dir/rtk" hook claude) || exit 0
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
exit 0
