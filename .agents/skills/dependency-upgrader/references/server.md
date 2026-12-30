# Server: Gradle libraries, plugins and wrapper

Versions live in `server/gradle/libs.versions.toml`, the wrapper and a few literals in build scripts.

## Versions

The releases of a library are listed in `https://repo.maven.apache.org/maven2/<group as path>/<artifact>/maven-metadata.xml`, those of a plugin under `https://plugins.gradle.org/m2/`.

## Companions

Gradle settles a conflict by picking one version, so a mismatch can compile and fail at run time.

- A library without a version follows a BOM: upgrade the BOM rather than pinning the library.
- Run for each application and test classpath that has it, to see who brings it in and which version wins:

```bash
cd server
./gradlew --no-daemon :apps:web:dependencyInsight --dependency <name> --configuration runtimeClasspath
```

- Spring Modulith, Hibernate and Testcontainers each publish the Spring Boot versions they support.

| Dependency | Coupling |
| --- | --- |
| ANTLR | Tool, runtime and the `antlr4` package in `client/packages/language` share one version. |
| ICU4J | Its Unicode version is the one [the product specification](../../../../docs/product/general.md) states. A newer one is a product change that moves `testing/unicode` and the client's text counting. |
| OpenTelemetry Logback appender | An alpha artifact that must not raise the OpenTelemetry version Spring Boot manages. |

## Deprecations

`javac` warnings and Gradle's messages about build scripts and plugins:

```bash
cd server
./gradlew --no-daemon testClasses jmhClasses --rerun-tasks --no-build-cache --warning-mode all \
  -I ../.agents/skills/dependency-upgrader/references/deprecation-report.init.gradle
```

A renamed or removed configuration property fails silently. For a Spring upgrade, add `runtimeOnly("org.springframework.boot:spring-boot-properties-migrator")` to each application, read what it reports at startup, and remove it before committing. It sees only the properties that run loads, so also search `server/`, `helm/`, `compose.yaml`, `deploy/`, `e2e/` and `.github/` for every property the release notes name, including its environment variable form.

## Checks

- Build the packaged login UI first: `pnpm install --frozen-lockfile && pnpm build:authorization` in `client/`.
- `./gradlew --no-daemon build` in `server/`, with Docker running; compare the test count with the base.
- `./gradlew --no-daemon :apps:openapi-generator:generateOpenApi`; explain every difference in the committed file.
- After a grammar or ANTLR change, `:modules:internal:language:generateClientLexer`, then compare with `client/packages/language/src/generated/`.
- A library that renders a page needs a look at that page or the E2E run.

On `429 Too Many Requests`, lower Gradle's parallelism or use a local repository override through an init script, and never commit it.
