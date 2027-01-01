---
type: Engineering Standard
title: "Test execution reporting"
description: "How the test jobs of CI collect execution evidence and how Allure Report 3 presents it."
tags:
  - testing
  - ci
---

# Test execution reporting

Allure Report 3 presents what CI ran. It is a reporting layer: the runners still decide pass or fail, the [traceability gate](test-traceability.md#test-case-traceability) still decides whether an implementation exists, and [QC](independent-qc.md) still decides whether a test proves its case. The `CI gate` does not depend on the report.

## How evidence travels

1. Each test job writes raw Allure results: Vitest with `ALLURE_RESULTS_DIR`, Gradle with `-PallureResults=<directory>`, Playwright with the `allure-playwright` reporter.
2. [`collect-test-results`](../../../.github/actions/collect-test-results/action.yml) runs `pnpm run repo report collect`, also after a failure, and uploads the result as `test-results-<source>-<variant>` for one day.
3. The `Test report` job runs `pnpm run repo report merge`, then `allure generate`, and uploads `allure-report`, the generated report, and `allure-results`, the merged `*-result.json` files that it was generated from, for seven days. The run summary links it and lists the counts by runner and by feature. A second job posts the same summary as one comment on the pull request and updates it; it alone can write, and it runs no code of the repository. A pull request from a fork gets no comment.

| Source              | Jobs that report                                                 |
| ------------------- | ---------------------------------------------------------------- |
| `junit`             | Both server parts                                                |
| `vitest`            | Client verification, and the component tests of current browsers |
| `playwright-e2e`    | The report job of each E2E environment, from the merged blobs    |
| `playwright-visual` | The screen tests of the capture shards, and the comparison       |

The component tests of the oldest supported browsers run without the reporter, so that it cannot change their result. Each job reports only its status: a failed one makes the evidence of `vitest` incomplete, and its failures stay in the job log and screenshots.

Tests declare nothing new. Requirement and Test Case IDs, features and the `[#123]` bug prefix are read from the metadata that [traceability](test-traceability.md) already requires, and the layer from the file or class name.

## What may be uploaded

Raw results hold assertion values, steps, parameters and attachments. `collect` keeps only the name, status, times, identity, metadata labels and the first line of a failure message, cut to 500 characters and masked with the [redaction rules](../../architecture/redaction.md). Masking finds known shapes only, so a message can still hold a secret that a test printed in another shape: tests use synthetic data. Traces, screenshots, videos and visual differences stay in the native artifacts, with their own access and retention. Artifacts of a public repository can be downloaded by anyone who is signed in, so never add a field to `collect` without this review.

## Incomplete evidence

A job that did not succeed or left no result, and a job or matrix part of a selected check that uploaded nothing, appear in the report as `broken` entries under `Incomplete evidence`. A failed job is incomplete because it may have stopped before every test ran; its results still count as results, and its failures as failures. Results of another revision or run are rejected. Absence is never a pass.

A cancelled workflow run builds no report. A job that is run again replaces its artifact only when it uploads one, so after a re-run whose upload failed, the results of the earlier attempt of the same revision still answer.

A retry within one run keeps one identity, so a test that failed and then passed counts as flaky. Runners, jobs and browsers keep separate identities.

## History and hosting

`next` saves the Allure history in the Actions cache, and a pull request reads it without saving. The cache can be evicted, so history is a trend aid, not a record. It keeps the last 20 runs; one run of every check adds about 12 MB before compression.

The `Test report` job removes the Google Analytics script that Allure puts in the report. A report that you generate locally still has it.

The report is an artifact, not a hosted site. GitHub Pages would publish test names and failure messages of unmerged and fork branches to everyone, and needs a write token in a workflow that runs their code. Revisit this if maintainers want a public trend page of `next` only.

## Read it locally

```bash
pnpm exec allure open <downloaded-artifact>/allure-report
```

`allure-evidence.json` in the same artifact holds the revision, the manifests, the gaps and the totals for tools.

## Evidence of a Test Case

The report answers what ran. Whether one Test Case is proven also depends on the catalogue, on [native discovery](test-traceability.md#how-references-are-listed) and on QC. `repo cases evidence` joins them without repeating the Allure report:

```sh
git checkout <tested SHA>
pnpm -s run repo cases evidence TICKETS-TC-0001 --results allure-evidence.json
pnpm -s run repo cases evidence --requirement TICKET-FR-0001 --results allure-evidence.json --qc qc-verified.json
```

`allure-evidence.json` is in the `allure-report` artifact. Check out the SHA that it names: for a pull request, that is the merge commit that CI tested, and `headSha` names the head that it merges. The answer keeps each dimension apart:

| Field            | Values                                                                                 |
| ---------------- | -------------------------------------------------------------------------------------- |
| `specification`  | `active`; a retired or unknown ID is an error                                          |
| `implementation` | `missing`, `implemented`, `outdated`, `incomplete-discovery`                           |
| `discovery`      | `complete` when every runner that can hold the layer was listed                        |
| `execution`      | `passed`, `failed`, `skipped`, `not-executed`, `insufficient-evidence`, `not-supplied` |
| `qc`             | `verified`, `outdated`, `not-recorded`                                                 |

`state` is the first thing that stands between the case and proof: `Outdated`, `Missing`, `Insufficient evidence`, `Failed`, `Skipped`, `Not executed`, `Implemented` (no results supplied), `Passed` or `QC-verified`.

Execution is `insufficient-evidence`, never a pass, when the results are of another revision, the checkout has uncommitted changes, a runner was not listed, a source of the case did not finish, a declared test has no result or a result declares an older version of the case. A failure still shows as `failed`.

The QC record is written only by [independent QC](independent-qc.md): `{"sha": "<reviewed SHA>", "verified": ["TICKETS-TC-0001:<fingerprint>"]}`. It holds for that revision and that version of the case. For a pull request, QC records the head that it reviewed, which matches the `headSha` of the results. Passing tests and `@automated` are not QC verification. The file is not signed: treat `verified` as a pointer to the QC report, not as proof that a review happened.
