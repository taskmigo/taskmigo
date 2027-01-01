---
type: Engineering Standard
title: "Mutation testing"
description: "Which rules are mutated, how to run and read the reports, and the measured baseline."
tags:
  - testing
---

# Mutation testing

A mutation tool changes the code in small ways and runs the tests again. A mutant that no test detects points at a rule that is executed but not checked. StrykerJS mutates TypeScript and PIT mutates Java.

## Scope

Mutation testing covers rules where a silent mistake exposes data or changes what a user may query, and whose tests need no server or database.

| Module                                | Rules                                          | Configuration                                                                               |
| ------------------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `client`                              | Origin-scoped URLs, return targets and masking | [stryker.config.mjs](../../../client/stryker.config.mjs)                                    |
| `server/modules/foundation/redaction` | Masking before data is stored or sent          | [build.gradle.kts](../../../server/modules/foundation/redaction/build.gradle.kts), `pitest` |
| `server/modules/query`                | `filterBy` compilation and query validation    | [build.gradle.kts](../../../server/modules/query/build.gradle.kts), `pitest`                |

Add a module when its unit tests run without infrastructure. Do not add a test only to raise a score.

## Run it

```sh
pnpm --dir client test:mutation
(cd server && ./gradlew pitest)
pnpm -s run repo mutation
```

The last command prints one table for both tools and the location of every mutant that no test detected. HTML reports are in `client/build/mutation` and `server/modules/*/build/reports/pitest`.

[Mutation testing](../../../.github/workflows/mutation-testing.yaml) runs the same commands weekly and on demand, writes the table to the run summary and keeps the reports for 7 days. It is not a pull request check, and a score does not fail it. Maintainers may set a threshold once several runs show how the scores move. Allure has no reader for either report format, so the scores are not part of the Allure report.

## Read a result

| Status      | Meaning                                                    | What to do                                                        |
| ----------- | ---------------------------------------------------------- | ----------------------------------------------------------------- |
| Killed      | A test failed                                              | Nothing                                                           |
| Survived    | Tests ran the changed code and passed                      | Decide which of the two rows below applies                        |
| No coverage | No test ran the changed code                               | Find the requirement; if it has no case, report a catalogue gap   |
| Timeout     | The change made a test run too long; it counts as detected | Check that it is a loop the change created and not a slow machine |
| Invalid     | The changed code could not be loaded or the tool failed    | Treat as a tool failure, not as evidence about the tests          |

For a survivor, either:

- **A test is weak.** Some input behaves differently after the change. Add the assertion that states the requirement, following [test first](test-driven-development.md). If no requirement says which behavior is right, ask rather than copying the current behavior into a test.
- **The mutant is equivalent.** No input behaves differently. Record why in the pull request; do not write a test for it and do not contort the code to remove it.

## Baseline

Measured on 1 January 2027 on a 4-core Linux container. The score is detected mutants divided by valid mutants.

| Module                                | Mutants | Score | Survived | No coverage | Run time |
| ------------------------------------- | ------: | ----: | -------: | ----------: | -------: |
| `client`                              |     260 | 95.8% |       10 |           1 |     15 s |
| `server/modules/foundation/redaction` |      84 | 88.1% |       10 |           0 |     12 s |
| `server/modules/query`                |     193 | 67.4% |       33 |          30 |     15 s |

A full run takes under a minute after dependencies are installed, so it does not use incremental or changed-module execution. Revisit that if the scope grows past the 30-minute budget of the workflow.

The survivors have not all been classified. Two examples show the difference:

- Equivalent: emptying the `catch` block in `url.ts` still returns `undefined`.
- Weak test: changing `depth + 1` to `depth - 1` in the masking recursion, in both languages, goes unnoticed, so no test reaches the nesting limit.

A weak assertion is reported as intended: replacing the tests of `navigation.ts` with one that only asserts `toBeDefined()` lowered its score from 100% to 36% and listed the surviving conditions.

## Tool limits

- Stryker copies only `client/` into its sandbox, so its build command also copies the shared [redaction cases](../../../testing/redaction/cases.json).
- PIT excludes the architecture tests, which read the compiled classes that mutation rewrites.
- PIT 1.31.1 with its JUnit 5 plugin 1.2.3 was verified against JUnit 6 and Java 26. Check it again when any of them changes.
