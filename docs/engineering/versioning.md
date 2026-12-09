# Application versioning

The root [VERSION](../../VERSION) identifies a product release, not an integration. Git revision identifies each build. Web, Worker, Migration, Client and Helm appVersion mirror VERSION. Database schema, REST API and Helm chart versions remain independent.

## Development integration

The initial pre-release VERSION is 0.1.0-SNAPSHOT. Its one-time initialization is allowed only on a PR targeting next. After initialization, every ordinary PR, including stacked PRs, inherits its actual base VERSION. The read-only Version gate rejects version drift; no bot bumps ordinary PRs. Rebase PR branches onto their actual base and keep the incoming range linear; Version rejects internal merge commits regardless of their messages. The final integration into next uses a merge commit to preserve the reviewed problem-scoped Conventional Commits. Existing target-branch merges are outside the incoming PR range. Commitlint validates every incoming non-merge commit, independently of release severity. Integration merge messages are exempt; GitHub's default merge subject is allowed. Run `npm run repo -- version lint --base <base-sha> --head <head-sha>` to validate non-merge messages in an exact range. The next push gate validates all newly introduced non-merge commits, including those reachable through the integration merge. Before merge, rebase a stale source branch against its actual base; do not merge the target into the source. Keep the root tooling in the private root npm package.

Every ordinary PR adds exactly one Changie fragment summarizing its changes, regardless of how many problem-scoped commits it contains:

```sh
mise install --locked changie
mise exec -- npm run repo -- changelog new
```

Commit the YAML fragment once per PR; it can summarize multiple related commits. Choose the category that best represents the primary change. For noninteractive authoring, use `--interactive=false --kind fixed --body "Correct ticket sorting when priorities match."`. Inherited fragments are immutable. Version CI uses `npm run repo -- changelog preview-pr --base <base-sha> --head <head-sha>` to reject zero or multiple new fragments against the immediate target base, including stacked PRs. Inherited fragments do not count. The cumulative release planner and push-range preview still support multiple entries; Release PRs contain generated cumulative release notes instead of a new fragment. Run `mise exec -- npm run repo -- test` for CLI and policy tests and `npm run repo -- --help` for available commands.

### Dependabot updates

Dependabot uses Conventional Commit prefixes for Gradle, npm and GitHub Actions. The Dependabot changelog workflow runs on the trusted target revision of same-repository Dependabot PRs to next. It inspects the immutable PR Git objects, verifies the existing version policy and uses the pinned Changie CLI to generate a maintenance fragment. The write-capable job never checks out or executes the PR source. An existing valid fragment is a no-op; malformed or multiple fragments remain errors.

The generated commit includes the documented `[dependabot skip]` marker so Dependabot may replace it on rebase. A new synchronize event regenerates a missing fragment from the new dependency commit range. A stale head, stale base or closed PR cannot be deliberately overwritten; the push uses an exact head lease. Required PR checks still run against the resulting revision. GitHub may require a maintainer to approve workflow runs triggered by the workflow token; no automation approves or merges the PR.

For legacy PRs with nonconforming commit subjects, request `@dependabot recreate` after the configuration is integrated. This overwrites existing edits, so inspect them before requesting recreation. For PRs older than 30 days, request a manual rebase or recreate as appropriate. Check the current PR head and all required workflows before merging. Major dependency upgrades still require normal compatibility review.

## Explicit release

Dispatch **Prepare Release** on next. It computes the highest Conventional Recommended Bump from all original non-merge commits after the previous release tag, or after the unversioned first-parent boundary for the initial development cycle. Breaking changes select major, features select minor, and other allowed work selects patch. Every non-merge commit in the release range must pass Commitlint. Merge messages are excluded from validation and severity calculation. SNAPSHOT suffix is preserved; first stable publication still requires separate approval and migration gates.

The workflow creates a single `release/v<VERSION>` commit and PR containing only the seven literal version mirrors and `.changes/releases/v<VERSION>.md`. The cumulative release notes are rendered with pinned Changie from the complete unpublished fragment range; older notes and fragments remain immutable. Release PRs need no redundant fragment. Version CI independently recomputes the plan and checks exact content, the source branch, the single commit on the current next base and the absence of unrelated changes. If next advances, recreate the release proposal from the new base instead of merging additional development work into it.

The workflow uses only GITHUB_TOKEN and requires the repository setting **Allow GitHub Actions to create and approve pull requests** under Settings → Actions → General. If GitHub requests approval for bot-triggered workflows, approve them before reviewing. The preflight rejects a disabled setting when the API exposes it; reading this administrative setting may be denied to GITHUB_TOKEN, in which case the workflow warns and GitHub still enforces permission on PR creation.

The workflow invokes the root CLI command `npm run repo -- version prepare-pr` for remote preparation. It requires the exact base SHA, source branch, GitHub repository and PR body file; it independently verifies the prepared commit against the release plan before any remote mutation. Use `npm run repo -- version prepare-pr --help` for arguments. Branch creation uses a create-only lease. On retry, the workflow reuses an existing release branch only when its single parent, complete Git tree and commit message match the freshly calculated release candidate. It returns a matching open same-repository PR or creates the missing PR. By default, a stale base, differing tree, unexpected PR or concurrent ref change fails without deleting or overwriting anything. If PR creation fails after a push, enable the required repository/organization setting and rerun the workflow on next; alternatively, inspect the branch and open the PR manually. If next has advanced, dispatch Prepare Release with `refresh: true` (CLI `--refresh=true`) to replace an obsolete proposal only after independently verifying its original release plan, single commit and older first-parent next base. The version must remain unpublished and the branch must have no open same-repository PR. Refresh uses an exact observed-SHA force-with-lease and rechecks the remote refs and PR state before push; it never deletes a branch, bypasses an open review, or moves a tag. Close and review an obsolete open PR manually before refreshing. If the calculated version changes, the new version gets its own branch; inspect unrelated obsolete proposals separately.

Merge the approved Release PR using a merge commit. GitHub's default merge message is allowed; the exact merge parents and tree are still independently verified before publication. The trusted Release workflow qualifies only the exact two-parent merge of a same-repository release branch, requires all twelve successful push workflows for that SHA, and independently verifies the release plan and merge tree before creating an immutable tag and GitHub Release. Ordinary merges never publish. Release notes come from the verified committed file. SNAPSHOT releases are prereleases. A retry verifies the existing tag target, metadata and notes, and can recover a missing release without moving its tag. Use Release workflow dispatch with the exact merged release SHA for recovery.

Protect next with required up-to-date checks and review; protect version tags against updates and deletions. The Prepare Release workflow is manual; publication is not a deployment. A release whose version changed but whose tag is missing blocks preparation of a later release until recovered. Protect release branches and review the generated metadata; the branch name alone does not authorize arbitrary changes.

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
