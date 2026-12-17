---
type: Runbook
title: "Native setup"
description: "Configure and verify the pinned native AI-DLC harness."
tags:
  - ai-dlc
  - setup
---

# Native setup

Install the native AI-DLC command using the pinned release from the
[upstream releases](https://github.com/awslabs/aidlc-workflows/releases). Follow the
[verified installation instructions](https://awslabs.github.io/aidlc-workflows/guide/18-install-and-lifecycle/#project-pins-and-ci)
for your operating system; do not install an unreviewed latest release. Install GitHub Copilot, Codex or Claude Code separately.
Run the following commands from the repository root after installation.

For GitHub Copilot (CLI or VS Code):

```sh
task aidlc:copilot
```

For Codex CLI:

```sh
task aidlc:codex
```

For Claude Code (reads the root `CLAUDE.md`, which imports `AGENTS.md`):

```sh
task aidlc:claude
```

Without Task, run the equivalent commands:

```sh
aidlc config --harness copilot --mcp none --download
aidlc doctor
```

Use `--harness codex` or `--harness claude` instead for the other hosts. Configure only one harness per checkout: the
upstream-managed root instruction blocks of Copilot and Codex are incompatible. Use independent clones; do not force an incompatible
configuration. The upstream runtime is generated locally, not vendored into Taskmigo.

Read the [Copilot](https://awslabs.github.io/aidlc-workflows/guide/harnesses/copilot/) or
[Codex](https://awslabs.github.io/aidlc-workflows/guide/harnesses/codex-cli/) guide for supported host versions and
hook trust. For Copilot CLI, trust the project folder; for VS Code, trust the workspace and enable chat hooks. For
Codex, inspect and trust the generated project hooks. For Claude Code, approve the project hooks, then restart it. Keep provider credentials in user settings, not the repository.
Use your existing model provider; this integration does not require Amazon Bedrock or add MCP servers.

Run the host-level doctor (`/aidlc --doctor` in Copilot or Claude Code, `$aidlc --doctor` in Codex) before starting. Do not
bypass hook trust, approval, sandbox, or repository verification controls to make the doctor pass.
