---
name: server-dependency-upgrader
description: Use when upgrading the libraries, build plugins or Gradle wrapper of the Taskmigo server, including moving code, build scripts and configuration off the APIs the new versions deprecate.
---

# Server dependency upgrader

An upgrade is done when the newest versions that the project's constraints allow are in use **and** nothing in the server still relies on an API, property or build feature that those versions deprecate. A version bump alone is not the result.

## 1. Fix the scope

- Read the repository and server `AGENTS.md`, `CONTRIBUTING.md` and `server/ARCHITECTURE.md`. Record the base commit.
- List open pull requests that touch `server/gradle/`, `server/build.gradle.kts` or a module build script, including Dependabot's. Build on a related one or name it; do not silently duplicate it.
- Run a full build on the unchanged base first. It tells an upgrade failure apart from one that was already there, and records the test count to compare with.

## 2. Inventory and target versions

Versions live in `server/gradle/libs.versions.toml`, the Gradle wrapper and a few literals in build scripts. Compare them all with their registries from the repository root:

```bash
python3 -I .agents/skills/server-dependency-upgrader/references/outdated.py
```

Libraries without a version follow a BOM; upgrade them through the BOM rather than pinning them. Take stable releases, staying in the channel already used where no stable release exists.

## 3. Check what must not move on its own

A newest release can break a contract that lives outside the version catalog. Confirm each before changing the version, and report what you hold back.

| Dependency | Constraint |
| --- | --- |
| ICU4J | Its Unicode version must be the one [the product specification](../../../docs/product/general.md) states. A newer Unicode is a product change that also moves the conformance data in `testing/unicode` and the client's text counting. |
| ANTLR | Server tool and runtime share one version with the `antlr4` package in `client/packages/language`. Regenerate the client lexer and parser after a change. |
| OpenTelemetry Logback appender | An alpha artifact that must not raise the OpenTelemetry version Spring Boot manages. |

Search the build scripts, `docs/` and the client for each library you change, and add a row here when you find a new coupling.

## 4. Read the release notes

For every version between the current and the target one, read the publisher's release notes and migration guide, not a summary from memory. Note removals, deprecations, changed defaults, renamed properties, security fixes and new checks. A new default can change behavior without any compile error. A minor release of Spring Boot, Spring Modulith, Hibernate or Testcontainers usually needs its migration guide.

## 5. Upgrade and migrate

Change the versions, then collect every deprecation before editing code:

```bash
cd server
./gradlew --no-daemon testClasses jmhClasses --rerun-tasks --no-build-cache --warning-mode all \
  -I ../.agents/skills/server-dependency-upgrader/references/deprecation-report.init.gradle
```

It covers two kinds of warnings: `javac` `[deprecation]` and `[removal]` lines, and Gradle's own messages about build scripts and plugins. Then, after `./gradlew --no-daemon build`, check configuration properties, which fail silently:

```bash
python3 -I .agents/skills/server-dependency-upgrader/references/deprecated-properties.py
```

- Move each usage to the replacement the library documents, including usages that were already deprecated before this upgrade. Do not suppress a warning to make it disappear.
- When a replacement changes behavior, treat it as a behavior change and follow the repository's review policy.
- A deprecation that only a plugin or library of ours can fix stays; report it with its owner.
- Adopt a new option only when it replaces something deprecated or the task asks for it.

## 6. Verify

- The server packages the login UI, so build it first: `pnpm install --frozen-lockfile && pnpm build:authorization` in `client/`.
- Run `./gradlew --no-daemon build` in `server/` with Docker running, and compare the test count with the base run.
- Run `./gradlew --no-daemon :apps:openapi-generator:generateOpenApi` and explain every difference in the committed OpenAPI file.
- After a change to the grammar or ANTLR, run `:modules:internal:language:generateClientLexer` and compare with `client/packages/language/src/generated/`.
- A library that renders a page, such as the API reference, needs a look at that page or the E2E run on the pull request.

A registry that answers `429 Too Many Requests` is a problem of the machine, not of the project: lower Gradle's parallelism or use a local repository override through an init script, and never commit that override.

## 7. Deliver

Follow `CONTRIBUTING.md` for commits, the one changelog fragment, the pull request template and independent reviews. In the description, list what was upgraded (old and new), what was migrated, what was held back and why, and the verification you actually ran.
