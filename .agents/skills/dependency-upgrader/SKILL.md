---
name: dependency-upgrader
description: Use when upgrading a named library, tool, runtime, image or action, or reviewing a Dependabot pull request - including when a release removes or deprecates APIs, or needs other packages to move with it.
---

# Dependency upgrader

The person names a package; they may not know what it drags along or what its releases changed. Finding that out is your job.

**The version number is the smallest part of an upgrade.** It is done when every package that has to move has moved, and the code, configuration, tests and docs use what the new versions recommend: nothing removed, deprecated, scheduled for removal or superseded.

## Workflow

Work in this order. Each step produces something the next one needs.

### 1. Target

- Upgrade the packages the person names; if none is named, ask which. Each means that package plus what it cannot work without, not a general refresh.
- Take the newest stable release, staying in the channel already used where no stable release exists, unless the person gave a version.
- Read the reference for each area involved and look for an open pull request on the same manifests.
- Record the base commit and run the area's checks on it, so a new failure can be told apart from an old one.

| Area | Declared in | Reference |
| --- | --- | --- |
| Server | `server/` Gradle files | [server.md](references/server.md) |
| pnpm | `package.json` in the root, `client/`, `e2e/`, `visual/` | [node.md](references/node.md) |
| Platform: tools, runtimes, images, actions, Kubernetes | `mise.toml`, Dockerfiles, `compose.yaml`, `deploy/`, `Taskfile.yml`, `.github/workflows/`, `.devcontainer/` | [platform.md](references/platform.md) |

### 2. Upgrade set

For each package and its target version, check:

- **Requires:** peer dependencies, minimum runtime, compiler, build tool and framework versions, the publisher's compatibility matrix.
- **Required by:** dependents that reject the new version.
- **Family:** packages released in lockstep, such as one scope or one BOM.
- **Copies:** the same version written elsewhere. Search the whole repository; each hit moves with the upgrade or stays for a stated reason.

```bash
git grep -nF '<current version>' -- ':!*lock*' ':!.changes'
```

Repeat for everything this adds until nothing new appears. A package manager that accepts the set does not prove it is complete.

| Package | From → to | Why it moves | Evidence |
| --- | --- | --- | --- |

Move each companion no further than the requirement needs.

### 3. Change list

For every package in the set, read the release notes and migration guide of **every version**, patch and minor releases included, from the current one to the target, from the publisher, not from memory. Then search for how the repository uses what changed. Also run the area's deprecation tools: they and the notes each find what the other misses.

| Release says | Outcome |
| --- | --- |
| Removed, renamed, breaking | Migrate every usage |
| Deprecated, or removal announced | Migrate every usage, including ones older than this upgrade |
| New feature replacing something we do, including our own helper, patch or workaround | Migrate to it and delete what it replaces, even if the old way still works without a warning |
| New capability replacing nothing | Offer it; do not add it |
| Changed default or behavior | Accept or pin the old behavior on purpose, and test it |
| Security fix, new check | Report it; fix what it flags |

Write one row per change that matters, with the search that closes it:

| Package, version | Change | Our usage (files, or the search that found none) | Outcome |
| --- | --- | --- | --- |

### 4. Ask when the choice is not yours

Show both tables and ask before editing when a companion needs a major upgrade, users or operators get a new minimum or a manual step, product behavior would change, no compatible set exists, or a migration is too large for this change. Otherwise continue.

### 5. Migrate

- Change versions and regenerate lockfiles with their own tools.
- Apply the outcome of every row in the change list, with the publisher's codemod where there is one; review its diff.
- No compatibility flag, shim or warning suppression to keep the old way: that is not a migration. Migrate, or ask.
- Follow the repository's review policy for behavior changes.

### 6. Prove

- Run the checks of every area the set touches. Name the CI job for what cannot run here.
- Repeat the step 3 searches: no old usage is left.
- Run the deprecation tools again: what remains belongs to a third party, and you name it.

### 7. Deliver

Follow `CONTRIBUTING.md`. The pull request description carries the upgrade set, the change list with final outcomes, what was held back and why, and the checks actually run.
