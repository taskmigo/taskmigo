---
type: Engineering Standard
title: "Test traceability and regression tests"
description: "Requirement and Test Case metadata, bug title prefixes, fingerprinted references and duplication rules for tests."
tags:
  - testing
  - traceability
---

# Test traceability and regression tests

Every test that verifies product intent or was written for a bug declares what it is for, a test that proves a catalogue case references that case, and no test duplicates coverage that already exists. Unbounded test growth is as costly as missing tests: every test has to be maintained.

## Declare what the test is for

Use requirement metadata in every framework:

- **`requirement`:** an active Product Specification ID, such as `TICKET-FIELD-BR-0002`. Prefer the exact AC when the test proves it, otherwise the relevant BR, FR or UI ID. Never use a retired ID, invent one, or name a broader requirement than the assertions support. A test that verifies purely technical behavior declares none.
- **Bug provenance:** Quality Control prefixes each regression case title with `[#123]`, using the GitHub bug issue number when available and the fixing PR number only when no issue exists. Never use both for the same bug. For multiple distinct bugs, retain each prefix. If neither number exists yet, finalize the title and reviewed references before the PR is ready. Automated test names use the same prefixes: the test or `describe` title in Vitest and Playwright, such as `[#665] a chosen language stays`, and `@DisplayName("[#665] …")` in JUnit. An issue that only asks for a feature or an enhancement is not a bug and gets no prefix. Ordinary cases need no prefix. Preserve provenance when refactoring. Do not declare separate issue metadata.

| Framework        | How to declare                                                                                                                                                                                                            |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Playwright (E2E) | Native `annotation` entries of type `requirement` (one ID each), as described by the E2E test writer skill. Do not use tags for them.                                                                                     |
| Vitest (client)  | `it(name, { meta: { requirement: ["GENERAL-AC-0001"] } }, fn)`. The keys are typed in `client/test/vitest-meta.d.ts`, which each client project includes, and appear in the JSON reporter (`vitest run --reporter=json`). |
| JUnit 5 (server) | `@Tag("requirement:GENERAL-AC-0001")`, repeated for several values. Select with the Gradle test filter on the tag. JUnit has no native annotation for this, so tags carry it.                                             |

A test that proves a catalogue case also declares its [Test Case reference](#test-case-traceability).

Declare the metadata on the test, not on a comment. A `///` or `//` line may add context but never replaces the metadata.

## Test Case Traceability

Traceability answers whether a catalogue case has an implementation and which version of its specification that implementation declares. It does not say whether the test passes, is flaky or asserts the right thing; the test runners and CI own execution, and Quality Control owns correctness. **A matching fingerprint is a declaration that someone reviewed the test against that specification, not proof that the test is correct.**

The [catalogue](../../../testing/cases/README.md) is the expected side: ID, fingerprint and layer. The runners' own discovery is the actual side. Test source is never parsed.

### Reference

A reference is `testcase:<ID>:<fingerprint>`, such as `testcase:TICKETS-TC-0001:k7P2mX9a`.

| Framework  | Declaration                                                                   |
| ---------- | ----------------------------------------------------------------------------- |
| JUnit 5    | `@Tag("testcase:TICKETS-TC-0001:k7P2mX9a")`                                   |
| Vitest     | `meta: { testcase: ["TICKETS-TC-0001:k7P2mX9a"] }`                            |
| Playwright | `annotation: [{ type: "testcase", description: "TICKETS-TC-0001:k7P2mX9a" }]` |

`testcase` is the only key; `tc` and `testCase` are rejected. One test can declare several references, each with its own fingerprint, and several tests can reference one case. Declare the reference in the test declaration: Playwright annotations added while a test runs are not listed by discovery. The frameworks' own inheritance applies: a JUnit class tag and a Playwright `describe` annotation reach every test inside, while a Vitest test with its own `testcase` meta replaces that of its `describe`.

A test's layer comes from the name of its file (see [test layers](test-layers.md#name-the-file)). A reference counts only toward the case at its own layer. A test at another layer declares requirement metadata and the applicable bug title prefix, but no Test Case reference.

### Fingerprint

The fingerprint is the first 6 bytes (48 bits) of the SHA-256 of the canonical specification, in Base64URL without padding: exactly 8 case-sensitive characters matching `^[A-Za-z0-9_-]{8}$`. It detects changes and is not a security control. Two different specifications of one case can collide with a probability of about 1 in 2.8 × 10¹⁴.

The canonical specification is the UTF-8 JSON array `[layer, title, scenario]`, without added white space, where `scenario` is `null` or `[outline, steps, examples]`, each step is `[keyword, text, tableRows]` and each Examples table is `[header, rows]`, all in written order:

- The title loses the backticks around code.
- In the title and step text, runs of white space become one space. Text inside `"quotes"` or `` `backticks` `` is a literal and is kept as written.
- Table and Examples cells lose their surrounding padding only. `\|`, `\\` and `\n` are read as Gherkin escapes.
- Letter case and Unicode code points are kept; no normalization is applied.

The `@automated` tag, risk, requirements, rule, catalogue file, indentation, blank lines and line endings are not part of it, and changing one case never changes another's fingerprint.

```bash
node .github/policy/test-cases.mjs --fingerprint TICKETS-TC-0001               # add --mode=agent for JSON
```

A fingerprint is written by the author of the test, person or Coding Agent, after reviewing the specification against the test. No command writes or refreshes it, and discovery and validation never change a file. Do not copy a new value over an outdated one without that review.

### Author a test for a case

1. Write or change the case in the catalogue (Quality Control).
2. Get its fingerprint with `--fingerprint`.
3. Write or review the test.
4. Declare the reviewed reference.
5. Quality Control reviews the test and tags the case `@automated`. Until then the gate reports the reference as `TC_CATALOGUE_OUTDATED`.
6. Run `node .github/policy/test-cases.mjs --trace`, which lists the references with each runner and validates them.

### How references are listed

Each runner is asked for its tests without running them, so a failing, skipped or retried test is as much an implementation as a passing one:

| Source              | Native discovery                                                                                                |
| ------------------- | --------------------------------------------------------------------------------------------------------------- |
| `vitest`            | A run in `client/test/discover-test-cases.mjs` whose name filter matches no test; `vitest list` omits metadata. |
| `junit`             | The `testCaseDiscovery` Gradle task: JUnit Platform dry run with Open Test Reporting, which records the tags.   |
| `playwright-e2e`    | `playwright test --list --reporter=json` in `e2e/`                                                              |
| `playwright-visual` | The same in `visual/`                                                                                           |

Vitest lists every project but the other browsers and Storybook: browser tests are listed in Chromium, because metadata does not differ between browsers, and Storybook stories cannot implement a case. JUnit drops a syntactically invalid tag with only a warning, and a dry run does not report it, so discovery fails on JUnit warnings while it discovers, also when a test class cannot be loaded.

`--source=vitest` (repeatable) limits a local run to one or more sources. A case is judged missing only when every source that can hold its layer was asked and answered.

Discovery needs each boundary's installed dependencies; Vitest also needs Playwright's Chromium, the server needs `pnpm --dir client build:authorization`, and `e2e/` and `visual/` each need `pnpm run api:types`. `node --test .github/policy/test-case-discovery.integration.mjs` checks every source against a fixture suite.

### Completeness and provenance

The CI `Traceability` job lists all sources in one job from the checked-out revision, so no report is stored, uploaded or reused, and nothing can be stale. It does not depend on which test jobs ran or succeeded. A source is complete exactly when its discovery succeeded: no failed import, collection error, cut off or missing output. An incomplete source fails the job as insufficient evidence; the references it did list are still judged, and no case is reported missing from it.

### Results

| Code                        | Meaning                                                                        |
| --------------------------- | ------------------------------------------------------------------------------ |
| `TC_IMPLEMENTATION_MISSING` | A case tagged `@automated` has no reference.                                   |
| `TC_CATALOGUE_OUTDATED`     | A case without `@automated` has one.                                           |
| `TC_OUTDATED`               | A reference declares another fingerprint than the case has now.                |
| `TC_FINGERPRINT_MISSING`    | A reference has no fingerprint.                                                |
| `TC_REF_MALFORMED`          | A reference is not `<ID>:<fingerprint>`.                                       |
| `TC_REF_ALIAS`              | A test misspells `testcase` (`tc`, `testCase`), omits it, or uses it as a tag. |
| `TC_REF_UNKNOWN`            | No case has the referenced ID.                                                 |
| `TC_REF_RETIRED`            | The referenced ID is retired.                                                  |
| `TC_LAYER_MISMATCH`         | The test is at another layer than the case.                                    |
| `TC_EVIDENCE_INCOMPLETE`    | A source could not be listed completely.                                       |

A case without `@automated` and without a reference is simply not implemented. Every reference is judged on its own, so a current implementation never hides an outdated one, and one case can get several results. `--mode=agent` prints one JSON object per result and a summary object.

The registry at `testing/cases/retired-ids.json` reserves removed IDs. The Policy workflow compares it with the base revision and rejects changed or removed entries and reuse.

### Limitations

- A case needs one reference, not one per runner: removing one of several implementations is not reported.
- A test at another layer than the case cannot reference it.
- Metadata that a test adds only while it runs is not seen.
- A test declared only in some environments, such as inside an `if`, is listed as the discovery environment sees it.

## Do not duplicate

Before adding a test, look for its case in the [test cases](../../../testing/cases/README.md) and search for tests that already exercise the same behavior. Extend them when they fit.

- Add one test per layer whose behavior the fix changed, for example the form validation and the server validator. Do not repeat the same cases at both layers.
- When an official conformance suite exists, run it as the test and do not add hand-written cases on top. Make each case its own test so a failure names the case. The grapheme counters run Unicode's `GraphemeBreakTest.txt` from `testing/unicode/` on both client and server.
- Keep data shared by client and server tests in one repository-level directory under `testing/`, and add that path to the affected lists in `.github/ci/inputs.mjs`. Never copy it between `client/` and `server/`.
