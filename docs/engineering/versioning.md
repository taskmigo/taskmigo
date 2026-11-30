# Application versioning

The repository root [VERSION](../../VERSION) is the source of truth for all Taskmigo product applications: Web, Worker, Migration and Client. The initial pre-release version is 0.1.0-SNAPSHOT. The first public 1.0.0 release is a future major bump, not a change of suffix alone. Database schema versions, REST API versions and Helm chart versions are separate.

## Every pull request

Increment the numeric version relative to the latest target branch by exactly one semantic bump:

| Bump  | Example        | When                                             |
| ----- | -------------- | ------------------------------------------------ |
| Major | 1.2.3 to 2.0.0 | Breaking public contract or first stable release |
| Minor | 1.2.3 to 1.3.0 | Backward-compatible functionality                |
| Patch | 1.2.3 to 1.2.4 | Fix, refactor, documentation or maintenance      |

The optional SNAPSHOT suffix denotes an unreleased build; changing only the suffix is not a PR version bump. The first public release must set the target stable version in its version-bumping PR. Do not introduce compatibility guarantees before the first public release, or remove them after it.

Edit VERSION and match the literal version in server/build.gradle.kts, Client and private workspace package manifests, and Helm appVersion. The root VERSION file is authoritative; the Version workflow checks these mirrors directly. There is no synchronization script, build dependency on the root VERSION file, or runtime VERSION reader. The PR body must contain exactly one Version bump section with a matching Bump field and a concrete Reason field.

The Version workflow runs for every PR, including documentation changes, and revalidates on PR body edits. It compares the head to the actual base SHA and rejects a stale base tip. Numeric correctness and non-placeholder rationale are machine checked; the reviewer must still assess whether the claimed compatibility impact is truthful. Require the `Verify version` check with strict up-to-date branches in the GitHub ruleset for every merge target, disallow bypass and protect workflow changes through required review. This is repository configuration, not something a YAML workflow alone can enforce. Rebase older PRs and bump again if another PR changes the base version.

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
