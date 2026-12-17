# Contributing to Taskmigo

This file defines repository-wide contribution requirements. A more specific `CONTRIBUTING.md` in a subdirectory may add to or override these rules for that subtree.

## Development environment

Install [mise](https://mise.jdx.dev/getting-started.html) (see the [minimum version](mise.toml)) and Docker with Compose and Buildx. Docker remains a system prerequisite for integration tests and local deployments. Windows contributors can use WSL for the Bash-based deployment tasks.

Review the repository mise configuration before trusting it. Activate mise in your shell, or prefix commands with `mise exec --`. From the repository root:

```bash
mise trust
mise install --locked
mise exec -- pnpm install --frozen-lockfile
```

All workspaces inherit the [root Node.js and pnpm pins](mise.toml). The root tooling, client workspace and E2E package remain separate dependency boundaries with their own committed pnpm-lock.yaml. Use `pnpm install --frozen-lockfile` in each boundary. For a smaller installation, use `mise install --locked node pnpm` for TypeScript work or `mise install --locked java` for server work; install Changie as well for version and changelog operations.

The root config owns Java, Node, pnpm, Task, Helm, Minikube and Changie. Gradle Wrapper, package manifests and dependency locks, Docker image runtimes and the verified AI-DLC release pin retain their own responsibilities. Go Task still owns deployment orchestration. The existing Docker builders use the bundled npm solely to bootstrap the exact pinned pnpm version; application dependencies are always installed through pnpm.

To update tool versions, edit the root `mise.toml` and run `mise lock` (use `mise lock --bump` to refresh major-version requests). Commit the generated lockfile, not local overrides. Keep package engines, packageManager declarations and Docker tool versions aligned. Verify by regenerating with `mise lock`, checking `git diff -- mise.lock` from the root, and running `mise ls --current` and the affected checks. The pinned pnpm standalone release has no Intel macOS binary; use a supported Linux development environment on Intel Macs. For CI setup failures inspect the mise action and lock verification before changing application code.

## AI-driven development

For non-trivial AI-assisted engineering work, start with [AGENTS.md](AGENTS.md). Taskmigo uses the upstream [AWS AI-DLC](https://awslabs.github.io/aidlc-workflows/) engine, only in Claude Code, for the whole lifecycle. Repository rules, specifications and required verification remain binding.

The release is pinned in [`.aidlc-version`](.aidlc-version), and the Claude Code projection (`.claude/`, `aidlc/` memory and the managed `.gitignore` block) is committed. Run `task aidlc:install` (or `bash scripts/aidlc-install.sh`) to install the pinned release after its provenance is verified; use the same script in a cloud environment's setup script. Then start Claude Code, approve the project hooks, fully restart it, and run `/aidlc --doctor`. Put project rules in `aidlc/spaces/default/memory/project.md`, not in generated `.claude/` files.

Claude Code sessions use [RTK](https://github.com/rtk-ai/rtk) (Rust Token Killer, Apache-2.0 `oss` edition) to cut token usage: a committed `PreToolUse` hook in `.claude/settings.json` rewrites noisy shell commands into compact output. The release is pinned in [`.rtk-version`](.rtk-version). Run `task rtk:install` (or `bash scripts/rtk-install.sh`) once, and in a cloud environment's setup script, then restart Claude Code. The installer checks the archive against the release's SHA-256 list; upstream publishes no signature. Without `rtk` on `PATH` the hook does nothing and commands run unchanged. Use `rtk bypass <command>` when exact, unfiltered output is needed, for example when diagnosing a CI failure. Do not run `rtk init`: it edits the committed `CLAUDE.md`. To update the pin, review the upstream release, change `.rtk-version`, and run `task rtk:install`.

To update the pin, review the upstream release, change `.aidlc-version`, run `task aidlc:install` and `task aidlc:claude`, and commit the regenerated projection with the pin. CI regenerates the projection and fails on any difference.

## Engineering knowledge

Use the [engineering knowledge index](docs/index.md) to find relevant developer guides. Keep human-readable knowledge and evidence in the repository rather than private agent memory.

## Change quality

- Keep each change focused and exclude unrelated edits.
- Add tests for new behavior and important failure cases.
- Document public behavior, operational configuration, and significant decisions when applicable.

## Persistence rules

- Flyway owns the database schema. Do not create or update tables from application code.
- Application code must not execute raw SQL through `JdbcTemplate`, `JdbcClient`, native queries, or equivalent APIs.
- Use Spring Data repositories or the persistence API supplied by the owning library.
- Keep library-owned schemas aligned with their upstream definitions unless a documented database-specific substitution is
  required.
- Add an integration test for persistence behavior and migrations.

## Verification

Run the checks affected by your change before opening or updating a pull request.

Repository-wide tooling uses the root package.json and pnpm-lock.yaml; do not introduce nested packages for CI scripts. Expose repository versioning and release operations through the existing `pnpm run repo` CLI (`scripts/cli.mjs`); keep implementation modules import-only, with no standalone executable entry points. Workflows should supply orchestration and credentials, and invoke the CLI for these operations. Existing `github-script` adapters may import release modules where the GitHub API context is required. The Version tests check the Prepare Release workflow's CLI contract. Versioning and release tests: `mise exec -- pnpm run repo test`.

Repository formatting:

```bash
pnpm run format:check
```

For CI failures, follow the [CI runbook](docs/runbooks/ci/README.md), including exact-head canonical artifacts. Run affected local verification sequentially; do not enable Gradle or JUnit parallel execution or start concurrent verification processes.

Server:

```bash
cd server
./gradlew --no-daemon build
```

The server build includes Checkstyle for production and test sources. Qodana runs in GitHub Actions when server files
change.

Dockerfiles are checked by Hadolint in GitHub Actions when a Dockerfile changes.

Resolve all required pipeline failures before requesting review.

## Pull requests

Keep the pull request title and description current throughout the change. Update them whenever the implementation, scope, or verification information changes so reviewers never see stale metadata.

### Commits and release automation

Use Conventional Commits for every non-merge commit; the PR title remains plain sentence case. Ordinary and stacked PRs inherit the immediate base application version. Only an explicit Release PR may increment it; one-time initialization is the sole exception. Commitlint validates every incoming non-merge commit message, and the read-only [version gate](docs/engineering/standards/versioning.md) checks all version mirrors. For every ordinary PR, run `mise exec -- pnpm run repo changelog new` and commit exactly one categorized changelog fragment summarizing the PR's changes and their impact, regardless of commit count. Choose the category that best represents the primary change; guardrails and regression tests do not require separate fragments. Version CI counts new fragments against the immediate PR base; inherited fragments are immutable. A Release PR instead contains the generated cumulative release notes. Use the Prepare Release workflow, review the generated PR, and merge using a merge commit; GitHub Release publication is restricted to the verified Release PR merge. Do not create or move release tags manually.

### Commit responsibility and audit trail

Keep incoming PR history linear: rebase the source branch onto its actual target, replay problem-scoped commits, and remove internal merge commits before review. For integration into next, use GitHub's merge-commit method to preserve the reviewed commits and their identities. When combining stacked feature branches, replay their problem commits rather than creating an internal merge commit. The Version gate rejects merge commits in the incoming PR range; existing merges already in the target history are not a violation. Each non-merge commit must own exactly one independently reviewable problem or task, including its tests, documentation and generated outputs. A pull request may contain multiple such commits. Do not mix unrelated work, or leave intermediate repair commits for the same problem: amend or locally squash those repairs into their owning commit before merge. Never squash an entire multi-problem PR. Merge commits are integration metadata, not a substitute for problem-scoped work. GitHub's default integration merge subject is allowed. Merge commits are identified by their actual multiple parents, not their message text, and are excluded from Commitlint and release severity. The next push gate and release planner still validate every introduced non-merge commit. The PR gate rejects internal merges regardless of their messages; release verification still checks the exact two-parent integration and tree.

Use a Conventional Commit subject that describes the concrete action and affected component or behavior. Prefer a meaningful domain scope; explain why and include relevant issue references in the body when useful. Generic subjects such as `fix: fix pipeline`, `chore: update code` and `fix: address feedback` are rejected. For example:

- `fix(migration): reject installed versions newer than the build`
- `ci(version): verify application mirrors on ordinary pull requests`

Commitlint enforces the message format and rejects known vague subjects. Reviewers must inspect each commit diff and confirm its single responsibility and truthful message; CI cannot prove semantic cohesion from text alone.

### Title

Use a short, plain-language title that describes the main change. Do not use a Conventional Commit prefix such as `feat:` or `ci:`.

Example: `Verify Markdown files`

### Description

Follow `.github/pull_request_template.md`. Keep its section structure and checklist, and update them to reflect the actual implementation and verification status.
