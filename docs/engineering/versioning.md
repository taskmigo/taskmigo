# Application versioning

The root [VERSION](../../VERSION) identifies a product release, not an integration. Git revision identifies each build. Web, Worker, Migration, Client and Helm appVersion mirror VERSION. Database schema, REST API and Helm chart versions remain independent.

## Development integration

The initial pre-release VERSION is 0.1.0-SNAPSHOT. Its one-time initialization is allowed only on a PR targeting next. After initialization, every ordinary PR, including stacked PRs, inherits its actual base VERSION. The read-only Version gate rejects version drift; no bot bumps ordinary PRs. Rebase PR branches onto their actual base and keep the incoming range linear; Version rejects internal merge commits even if their messages pass Commitlint. The final integration into next uses a merge commit to preserve the reviewed problem-scoped Conventional Commits. Existing target-branch merges are outside the incoming PR range. Commitlint validates every incoming commit, including integration merge metadata, independently of release severity. Use `chore(merge): integrate ticket initialization (#371)` or an equally descriptive Conventional Commit subject when merging. Run `npm run repo -- version lint --base <base-sha> --head <head-sha>` to validate an exact range. The next push gate validates newly introduced commits, including the actual merge message generated after PR checks. Before merge, rebase a stale source branch against its actual base; do not merge the target into the source. Keep the root tooling in the private root npm package.

Every ordinary PR adds at least one independently authored Changie fragment:

```sh
mise install --locked changie
mise exec -- npm run repo -- changelog new
```

Commit the YAML fragment with its owning change. For noninteractive authoring, use `--interactive=false --kind fixed --body "Correct ticket sorting when priorities match."`. Inherited fragments are immutable. Version CI validates and previews only newly added fragments. Run `mise exec -- npm run repo -- test` for CLI and policy tests and `npm run repo -- --help` for available commands.

## Explicit release

Dispatch **Prepare Release** on next. It computes the highest Conventional Recommended Bump from all original non-merge commits after the previous release tag, or after the unversioned first-parent boundary for the initial development cycle. Breaking changes select major, features select minor, and other allowed work selects patch. All commit messages in the release range must pass Commitlint, but merge commit subjects are not used to infer severity. SNAPSHOT suffix is preserved; first stable publication still requires separate approval and migration gates.

The workflow creates a single `release/v<VERSION>` commit and PR containing only the seven literal version mirrors and `.changes/releases/v<VERSION>.md`. The cumulative release notes are rendered with pinned Changie from the complete unpublished fragment range; older notes and fragments remain immutable. Release PRs need no redundant fragment. Version CI independently recomputes the plan and checks exact content, the source branch, the single commit on the current next base and the absence of unrelated changes. If next advances, recreate the release proposal from the new base instead of merging additional development work into it.

The workflow requires the repository setting allowing GitHub Actions to create pull requests and uses only GITHUB_TOKEN. If GitHub requests approval for bot-triggered workflows, approve them before reviewing. Branch creation uses a create-only lease; an existing release branch is never overwritten. If a push succeeds but PR creation fails, inspect the branch and open the PR manually, or discard an obsolete branch after review.

Merge the approved Release PR using a merge commit with a descriptive Conventional Commit subject such as `chore(merge): integrate release v0.2.0-SNAPSHOT`. The actual release merge message is independently validated before publication. The trusted Release workflow qualifies only the exact two-parent merge of a same-repository release branch, requires all twelve successful push workflows for that SHA, and independently verifies the release plan and merge tree before creating an immutable tag and GitHub Release. Ordinary merges never publish. Release notes come from the verified committed file. SNAPSHOT releases are prereleases. A retry verifies the existing tag target, metadata and notes, and can recover a missing release without moving its tag. Use Release workflow dispatch with the exact merged release SHA for recovery.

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
