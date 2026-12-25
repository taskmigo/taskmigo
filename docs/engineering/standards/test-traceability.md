---
type: Engineering Standard
title: "Test traceability and regression tests"
description: "Requirement and issue metadata and duplication rules for tests."
tags:
  - testing
  - traceability
---

# Test traceability and regression tests

Every test that verifies product intent or was written for a bug declares what it is for, and no test duplicates coverage that already exists. Unbounded test growth is as costly as missing tests: every test has to be maintained.

## Declare what the test is for

Use the same two keys in every framework:

- **`requirement`:** an active Product Specification ID, such as `TICKET-FIELD-BR-0002`. Prefer the exact AC when the test proves it, otherwise the relevant BR, FR or UI ID. Never use a retired ID, invent one, or name a broader requirement than the assertions support. A test that verifies purely technical behavior declares none.
- **`issue`:** the GitHub issue of the bug the test was written for. File the issue first and link it from the pull request. A test written for a bug declares `issue`, and also `requirement` when a requirement covers the behavior.

| Framework        | How to declare                                                                                                                                                                                                                                              |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Playwright (E2E) | Native `annotation` entries of type `requirement` (one ID each) and `issue`, as described by the E2E test writer skill. Do not use tags for them.                                                                                                           |
| Vitest (client)  | `it(name, { meta: { requirement: ["GENERAL-AC-0001"], issue: ["taskmigo/taskmigo#560"] } }, fn)`. The keys are typed in `client/test/vitest-meta.d.ts`, which each client project includes, and appear in the JSON reporter (`vitest run --reporter=json`). |
| JUnit 5 (server) | `@Tag("requirement:GENERAL-AC-0001")` and `@Tag("issue:560")`, repeated for several values. Select with the Gradle test filter on the tag. JUnit has no native annotation for this, so tags carry it.                                                       |

Declare the metadata on the test, not on a comment. A `///` or `//` line may add context but never replaces the metadata.

## Do not duplicate

Before adding a test, look for its case in the [test cases](../../../testing/cases/README.md) and search for tests that already exercise the same behavior. Extend them when they fit.

- Add one test per layer whose behavior the fix changed, for example the form validation and the server validator. Do not repeat the same cases at both layers.
- When an official conformance suite exists, run it as the test and do not add hand-written cases on top. Make each case its own test so a failure names the case. The grapheme counters run Unicode's `GraphemeBreakTest.txt` from `testing/unicode/` on both client and server.
- Keep data shared by client and server tests in one repository-level directory under `testing/`, and add that path to the affected filters in `.github/ci/filters.yaml`. Never copy it between `client/` and `server/`.
