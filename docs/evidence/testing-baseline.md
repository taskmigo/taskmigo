---
type: Evidence
title: "Testing architecture assessment and baseline"
description: "Testing capabilities, limitations, measured baseline, library compatibility and proposed targets for issue #862."
tags:
  - testing
  - performance
---

# Testing architecture assessment and baseline

Phase 1 of [#862](https://github.com/taskmigo/taskmigo/issues/862). It records what exists, what is missing and what was measured at revision `762c053` on 2027-01-01, so that later phases are compared with the same scenarios.

## What exists

| Capability                              | Where                                                                                                                          |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Case catalogue owned by Quality Control | [testing/cases](../../testing/cases/README.md): 8 Gherkin files, 1,305 cases                                                   |
| Fingerprinted references, retired IDs   | [Test traceability](../engineering/standards/test-traceability.md), `.github/policy/test-case*`                                |
| Native discovery of four sources        | Vitest, JUnit dry run, Playwright `--list` for E2E and visual                                                                  |
| Feature selection and smoke set         | `testing/features.json`, [test layers](../engineering/standards/test-layers.md)                                                |
| Machine-readable diagnostics            | `test-cases.mjs --mode=agent`                                                                                                  |
| Failure diagnostics                     | Playwright traces and reports, E2E OpenTelemetry artifacts, visual review artifacts                                            |
| Independent review of cases and design  | [Quality Control](../engineering/standards/independent-quality-control.md), Software Architect, Security Reviewer and UX roles |

## Limitations found

- **Retrieval:** no command returns one case or a filtered list. An agent reads a whole `.feature` file; the catalogue is 391 KB, roughly 98,000 tokens at four characters a token. `--gaps` without `--mode=agent` prints 54 KB.
- **Change impact:** nothing maps a change to affected cases or tests. Feature selection is a manual choice.
- **Execution evidence:** results of JUnit, Vitest and Playwright are not joined to case IDs, are not kept across runs and cannot be queried. Traceability says that an implementation exists, never that it ran.
- **History:** no duration or flakiness trend. Flaky E2E tests fail CI (`failOnFlakyTests`), but nothing counts them over time.
- **Order dependence:** at this revision, `TicketQuerySchemaUnitTest` fails when `:modules:ticket:test` or `--tests '*UnitTest'` runs it before any test that boots Hibernate: the JPA static metamodel is still empty.
- **Serialization:** client integration files run one at a time over one shared Redis; server database tests reset one database; E2E cannot run two suites against one database.
- **Duplicated metadata:** requirement IDs and features are declared both on a case and on its test. This is deliberate and the traceability gate keeps the two consistent, so it stays.

## Measured baseline

Hardware: 4 vCPU, 15 GiB, Linux x86_64 container. Each figure is the mean of three runs with warm dependency caches unless stated. CI figures come from GitHub-hosted runners.

| Measure                                      | Result                                         |
| -------------------------------------------- | ---------------------------------------------- |
| Catalogue validation (`--gaps --mode=agent`) | 0.12 s, 44 bytes                               |
| One fingerprint (`--fingerprint`)            | 0.12 s, 113 bytes                              |
| Discovery: Vitest                            | 16.2 s (15.9 to 16.7)                          |
| Discovery: JUnit                             | 14.2 s warm, 115 s with a cold build           |
| Discovery: Playwright E2E / visual           | 0.8 s / 0.6 s                                  |
| Client `unit` project                        | 9.9 s, 1,670 tests (9.5 to 10.6)               |
| Client `integration` project                 | 25.7 s, 25 tests (one run)                     |
| CI wall time on `next`, six successful runs  | 11.1 to 19.3 min, median about 13 min          |
| CI job time, run 52921370852                 | about 106 job-minutes                          |
| Longest jobs in that run                     | Server web tests 688 s, E2E sandbox 644 s      |
| Artifacts of that run                        | about 134 MB                                   |
| Last 100 `next` runs that completed          | 24 completed CI pushes: 18 succeeded, 6 failed |
| Pull request runs re-run by a person         | 1 of the last 100                              |

Failures above include real defects, so they are not a flakiness rate. A flakiness rate needs the history that Phase 2 starts to keep.

## Library compatibility

Versions from the npm and Maven registries on 2027-01-01. "Verified" means that a later phase ran it against this repository.

| Library                                          | Version       | Note                                                                                |
| ------------------------------------------------ | ------------- | ----------------------------------------------------------------------------------- |
| `allure` (Report 3)                              | 3.34.1        | Node 22.18 or newer                                                                 |
| `allure-playwright`, `allure-vitest`             | 3.17.0        | Peers cover Playwright 1.65.2 and Vitest 5.1.2                                      |
| `io.qameta.allure:allure-junit-platform`         | 3.2.0         | JUnit Platform listener                                                             |
| `fast-check`, `@fast-check/vitest`               | 5.0.1, 0.6.2  | Peer covers Vitest 5                                                                |
| `net.jqwik:jqwik`                                | 1.10.2        | [Rejected](../engineering/standards/property-based-testing.md#java), anti-AI clause |
| `org.pitest:pitest-command-line`, JUnit 5 plugin | 1.31.1, 1.2.3 | Gradle plugin `info.solidsoft.pitest` 1.19.0                                        |
| `@stryker-mutator/core`, `vitest-runner`         | 10.3.0        | Peer covers Vitest 5                                                                |

## Targets

Proposed from the baseline, for maintainers to confirm. None of them is a CI gate.

| Measure                                  | Target                                  |
| ---------------------------------------- | --------------------------------------- |
| Retrieve one case by ID                  | at most 2 KB of output in under 1 s     |
| Discovery time per source                | not more than 10% slower                |
| CI added by reporting                    | at most 2 min wall time and 5% job time |
| Report artifacts of one run              | at most 100 MB, kept 7 days             |
| Property tests added to the unit project | at most 10 s                            |
| Scheduled mutation run                   | at most 30 min a week                   |

## Trade-offs

- Execution evidence is collected from the runners, not from a new store, so history is limited to what artifacts and the cache keep.
- Case retrieval reads the existing catalogue rather than a generated index: a second copy could go stale.
- Serialization is kept wherever isolation would need a server or database for each worker and the measured time does not justify it.

## Results

Measured on the same hardware on 2027-01-01, after the phases of #862, as the mean of three runs.

| Measure                              | Before             | After                                | Target             |
| ------------------------------------ | ------------------ | ------------------------------------ | ------------------ |
| Retrieve one case (`cases show`)     | a whole file       | 934 bytes, 0.27 s                    | 2 KB, 1 s: met     |
| Discovery: Vitest                    | 16.2 s             | 17.4 s (7% slower)                   | 10% slower: met    |
| Discovery: JUnit, warm               | 14.2 s             | 14.3 s                               | 10% slower: met    |
| Discovery: Playwright E2E / visual   | 0.8 s / 0.6 s      | 0.5 s / 0.4 s                        | 10% slower: met    |
| Client `unit` project                | 9.9 s, 1,670 tests | 9.5 s, 1,674 tests                   | 10 s added: met    |
| Client `unit` project with reporting | not reported       | 11.8 s                               | part of CI time    |
| Mutation analysis                    | none               | under 1 min                          | 30 min a week: met |
| CI added by reporting                | none               | not measured until the workflows run | 2 min, 5%          |
| Report artifacts of one run          | none               | not measured until the workflows run | 100 MB             |

Turning reporting on first failed two runs, and both causes are fixed: a traceability test also snapshotted the linked root packages, and Vite found the Allure client during a browser run and reloaded the page.

## Deferred and limits

- The workflow changes were not run on GitHub Actions before the pull request. The Kubernetes end-to-end, sandbox, visual comparison and minimum-browser jobs were not run with reporting at all.
- The component tests on the oldest supported browsers are not in the report or in case evidence. Maintainers have not approved this.
- Execution history is the Allure history cache of `next`. Nothing counts flakiness or duration over a longer time.
- Quality Control verification is recorded only when Quality Control supplies its record; nothing stores earlier records.
- Client integration files, server database tests and end-to-end suites stay serialized, for the reasons in [test determinism](../engineering/standards/test-determinism.md).
- Mutation testing covers three modules and has no threshold. Their survivors are not all classified.
- Java has no property-based library; see [the decision](../engineering/standards/property-based-testing.md#java).
- No obsolete tool was found to remove: Allure only adds a report, and each runner keeps its native output for diagnostics.
