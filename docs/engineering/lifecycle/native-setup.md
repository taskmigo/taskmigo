---
type: Runbook
title: "Native setup"
description: "Install the pinned AI-DLC release and use its committed Claude Code projection."
tags:
  - ai-dlc
  - setup
---

# Native setup

Taskmigo runs AI-DLC only in [Claude Code](https://code.claude.com/docs). The Claude Code projection (`.claude/`, the
`aidlc/` workspace records and the managed `.gitignore` block) is committed, so a fresh clone needs only the pinned
`aidlc` command. The release is pinned in [`.aidlc-version`](../../../.aidlc-version); do not install an unreviewed latest
release.

Run the following commands from the repository root:

```sh
task aidlc:install
```

The task runs [`scripts/aidlc-install.sh`](../../../scripts/aidlc-install.sh), which downloads the pinned release and verifies
its GitHub provenance attestation before installing it. It requires the GitHub CLI and network access to the GitHub
release and Sigstore hosts. Without Task, run `bash scripts/aidlc-install.sh`. In a disposable cloud session or
container, run the same script from the environment's setup script so every session starts with the pinned release.

Start Claude Code in the repository, approve the project hooks when prompted, then fully restart Claude Code; `/clear` is
not enough. Run `/aidlc --doctor` before starting a workflow. Do not bypass hook trust, approval, sandbox or repository
verification controls to make the doctor pass. Keep provider credentials in user settings, not the repository, and use your
existing model provider; this integration does not require Amazon Bedrock or add MCP servers.

## Updating the pin

1. Change `.aidlc-version` after reviewing the upstream release.
2. Run `task aidlc:install`, then `task aidlc:claude` to regenerate the projection.
3. Commit the regenerated `.claude/`, `aidlc/` and `.gitignore` changes together with the new pin. CI regenerates the
   projection from the pinned release and fails when the committed files differ.

Commit the `aidlc/` workspace records (memory, knowledge and intent records) as upstream describes; the managed
`.gitignore` block already excludes per-user cursors and machine-local runtime files. Do not edit generated `.claude/`
files by hand: put project rules in `aidlc/spaces/default/memory/project.md` instead.
