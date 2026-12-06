# Application versioning

The repository root [VERSION](../../VERSION) is the source of truth for all Taskmigo product applications: Web, Worker, Migration and Client. The initial pre-release version is 0.1.0-SNAPSHOT. The first public 1.0.0 release is a future major bump, not a change of suffix alone. Database schema versions, REST API versions and Helm chart versions are separate.

## Every pull request

Use Conventional Commits for each problem-scoped commit. Commitlint validates all commits between the actual PR base and head; PR titles remain plain sentence case. Only a PR targeting `next` increments the application version. Conventional Recommended Bump and SemVer select the highest increment once for that integration:

| Commit                                                 | Bump  |
| ------------------------------------------------------ | ----- |
| Any breaking change (`!` or `BREAKING CHANGE:`)        | Major |
| `feat`                                                 | Minor |
| `fix`, `perf`, and all other allowed maintenance types | Patch |

The optional SNAPSHOT suffix denotes an unreleased build and is preserved by automation. An unversioned base is bootstrapped to 0.1.0-SNAPSHOT only for a PR targeting `next`; an unversioned stacked base fails closed. The first public stable release requires a separately approved procedure and release gates.

The version planner calculates from the base SHA, not from the current head version. It updates only root VERSION, the literal Gradle version, four client manifests, and Helm appVersion. Workspace links in the pnpm lockfile are version-independent; CI verifies the frozen lockfile. The Version gate is read-only, independently recomputes the expected version, rejects stale bases and validates every mirror. A synchronization commit uses `chore(version): synchronize application version`, which cannot increase the highest bump beyond the patch floor. An already synchronized head generates no commit.

### Repository tooling

The existing root private npm package owns all repository-wide JavaScript development tools and their single root package-lock.json. Versioning source and tests live together in scripts/versioning; commitlint.config.mjs lives at the repository root. The client and E2E packages retain their existing independent package boundaries. Install dependencies with `npm ci --ignore-scripts` at the root and run `mise exec -- npm run repo -- test` to execute all versioning and Changie regression tests. The root CLI uses yargs for named commands, strict options and generated help. Run `npm run repo -- --help` or `npm run repo -- version plan --help`. Version plan produces JSON; changelog preview produces Markdown; both accept `--output` to write a file. Use `npm run --silent repo -- ...` when piping stdout to another process. The default checkout is the repository root; pass `--root` to operate on another checkout. GitHub workflows orchestrate the same CLI and use thin github-script adapters for privileged API calls. Publication remains gated by the trusted release workflow.

### Changelog entries

Every PR, including stacked PRs and maintenance-only changes, must add at least one Changie fragment. Use the pinned CLI from the repository root:

```sh
mise install --locked changie
mise exec -- npm run repo -- changelog new
```

Choose a category and describe the actual impact in reader-oriented language. Commit the generated YAML in .changes/fragments with the implementation. Agents can invoke the same CLI noninteractively (for example, `mise exec -- npm run repo -- changelog new --interactive=false --kind fixed --body "Correct ticket sorting when multiple tickets share a priority."`). Describe what changed and why it matters, and include upgrade instructions for breaking changes. Do not copy commit messages as a substitute for reviewing the actual change.

Commitlint and Conventional Recommended Bump still determine the semantic increment; Changie does not select or modify versions. The Version check validates and previews the PR's new fragments relative to its actual base in the job summary. Fragments already in the base are immutable. If a stacked child integrates into a feature branch, its fragment becomes part of that parent's eventual release; after a parent merges into next, retargeted children include only their own new fragments.

### Stacked pull requests

A PR targeting a feature branch inherits that branch's exact VERSION, even if its own commits are features or breaking changes. Commitlint still validates the PR's own commits. The planner corrects drift to the inherited version without incrementing. For example, a feature PR targeting next may use 0.2.0-SNAPSHOT; its stacked fix PR and stacked breaking-change PR both retain 0.2.0-SNAPSHOT. Once the parent is merged and a child is retargeted to next, calculate the child's own increment from the new base.

Taskmigo uses squash merges: the merged parent has a different commit identity. Rebase the child onto the new base using the original parent head as the commit-range boundary (for example, `git rebase --onto next <old-parent-head> <child-branch>`). Then retarget to next and verify the resulting diff contains only the intended child changes. Never replay the parent's entire commit history. The planner refuses a base that is not an ancestor of the head. It does not automatically rewrite branches, resolve source conflicts, or cascade rebases. Update a child branch when its parent advances.

### Trusted synchronization

The Synchronize version workflow runs on completion of the read-only Version PR workflow using trusted tooling from the default branch. It selects a live same-repository PR at the exact triggering head SHA, rejects ambiguous shared-head PRs, and never checks out, executes, or downloads artifacts from the triggering PR. It reads immutable commit objects as data. This avoids the elevated `pull_request_target` event, which is blocked by default in affected public repositories.

The job uses only the built-in `GITHUB_TOKEN` with Contents write and Pull requests read; no GitHub App, PAT, custom variable, or secret is required. The write uses GitHub's createCommitOnBranch expected-head lease after rechecking the live PR and base refs and SHAs. Concurrent head edits cannot be overwritten; stale bases must be updated before recalculation. The write step rechecks shared-head ambiguity immediately before the mutation. The local synchronization command refuses a different HEAD, dirty mirrors or symbolic links before writing any version file.

GitHub requires a maintainer with write access to select **Approve workflows to run** in the PR merge box after the bot updates its head. See [GITHUB_TOKEN workflow triggers](https://docs.github.com/en/actions/concepts/security/github_token). Do not merge until the new revision passes all required checks. An already synchronized PR is a no-op; the workflow does not dispatch checks to bypass approval.

Protect default-branch workflow changes with review and restrict `next` to PR merges with strict up-to-date required checks, including Verify version. Protect version tags against updates and deletions. In Settings → Rules → Rulesets, add Require status checks to pass with Verify version and require branches to be up to date before merging for next; configure the other mandatory checks according to their path-filter behavior. Create an active tag ruleset targeting v* with Restrict updates and Restrict deletions, without restricting initial creation by the release workflow. These settings are external prerequisites, not enforced by the workflow YAML alone.

Before this workflow reaches the default branch, or for fork PRs, a maintainer or contributor can perform the same synchronization from a clean checkout of the PR head using the trusted version tooling:

```sh
npm ci --ignore-scripts
npm run repo -- version sync --base <base-sha> --head <head-sha> --base-ref <base-branch>
git add VERSION server/build.gradle.kts client/package.json client/packages/*/package.json helm/taskmigo/Chart.yaml
git commit -m "chore(version): synchronize application version"
```

Use actual full SHA values and the actual PR base branch (for example, next or feature/parent) in place of the placeholders. Do not run untrusted fork tooling with repository credentials. Fork branches are never written by the privileged workflow.

## Automated releases

Release reacts to completed push workflows on next. All twelve named verification workflows run on VERSION changes. The release gate checks the exact merged PR SHA, next ancestry, committed version and latest successful push run for each required workflow. After qualification, the trusted read-only job obtains the original immutable PR head and uses `repo version verify-merge` to verify the exact squash parent, identical PR and merge trees, parent ancestry, the recomputed next-only increment and all mirrors. A stale or incorrectly versioned squash fails before tag creation even if its push checks are green. If the original commit object is no longer available, publication fails closed; recover the exact object before retrying. It publishes no release from a stacked branch, an arbitrary push, a failed build, or an older successful SHA. Early completion events do not publish; a later completion or manual recovery rechecks the evidence.

Publication creates an immutable `v<VERSION>` Git tag at the verified merge commit and uses the pinned Changie CLI to render developer-authored fragments added by the verified squash merge relative to its first parent. Neither commit messages nor the original PR head are needed for changelog content. The qualification job copies only new regular YAML blobs into an isolated temporary directory using trusted configuration and runs `changie batch <version> --dry-run --allow-no-changes=false`. Historical fragments stay in Git for audit and are never batched again. The publication job writes the generated Markdown to a temporary CHANGELOG.md and passes it to GitHub CLI with --notes-file. No changelog-only commit is pushed to next. SNAPSHOT releases are marked prerelease, not latest. A retry verifies an existing tag target, release metadata and the generated notes (ignoring trailing whitespace and CRLF differences); it can recover a missing release without moving a tag. A conflicting tag or release fails rather than being rewritten. Use Release workflow dispatch with the exact merged SHA for recovery. No tag-triggered workflow or second version bump is required.

The first stable release cannot be created by ordinary SNAPSHOT increments. Before releasing publicly, approve the stable transition and verify schema/data upgrade compatibility. The automatic workflow does not deploy or merge PRs.

## Build artifacts

Gradle declares its version directly in server/build.gradle.kts; each Spring Boot application embeds build-info metadata with product version, app name and Git revision. Next reads the version from its standard package manifest at build time and embeds the version and optional build revision in document metadata. Helm appVersion and private client package versions are synchronized mirrors. Helm chart version remains independent.

Use the existing Bake integration configuration from the repository root. Server and Client retain their independent app build contexts. Root VERSION is a CI reference; neither build reads it. For example:

```sh
export TASKMIGO_BUILD_VERSION="$(cat VERSION)"
export TASKMIGO_BUILD_REVISION="$(git rev-parse HEAD)"
docker buildx bake --file .github/docker-bake.integration.hcl --load integration
```

Bake applies OCI version and revision labels to all four images; the integration task checks their metadata. The build tooling supplies the revision, or GitHub Actions supplies GITHUB_SHA for non-container CI builds. Standalone local builds without revision metadata report unknown. No application executes Git or reads or validates the root VERSION file during build or startup. The Version workflow is responsible for version policy. Neither application version nor revision is an operator runtime configuration setting.

## Installed version

See [migration lifecycle](migration-lifecycle.md). The installation_state singleton stores the last successfully migrated product version, including version-only releases without SQL or Java migration changes. Application builds and installed database versions are different concepts. Do not infer the installed product version from Flyway history. The data pipeline rejects downgrades before reconciliation; full pre-Flyway downgrade prevention and released-version migration matrix verification are release gates.
