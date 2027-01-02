---
type: Engineering Standard
title: "Test execution reporting"
description: "How the test jobs of CI collect execution evidence and how Allure Report 3 presents it."
tags:
  - testing
  - ci
---

# Test execution reporting

Allure Report 3 presents what CI ran. It is a reporting layer: the runners still decide pass or fail, the [traceability gate](test-traceability.md#test-case-traceability) still decides whether an implementation exists, and [Quality Control](independent-quality-control.md) still decides whether a test proves its case. The `CI gate` does not depend on the report.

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

The component tests of the oldest supported browsers run without the reporter, so that it cannot change their result. Each job reports only its status: a failed one makes the evidence of `vitest` incomplete, and its failures stay in the job log and screenshots. A pull request runs no other component tests, so its report lists no browser test; a run of `next` does.

Tests declare nothing new. Requirement and Test Case IDs, features and the `[#123]` bug prefix are read from the metadata that [traceability](test-traceability.md) already requires, and the layer from the file or class name.

## What may be uploaded

Raw results hold assertion values, steps, parameters and attachments. `collect` keeps only the name, status, times, identity, metadata labels and the first line of a failure message, cut to 500 characters and masked with the [redaction rules](../../architecture/redaction.md). Masking finds known shapes only, so a message can still hold a secret that a test printed in another shape: tests use synthetic data. Traces, screenshots, videos and visual differences stay in the native artifacts, with their own access and retention. Artifacts of a public repository can be downloaded by anyone who is signed in, so never add a field to `collect` without this review.

## Incomplete evidence

A job that did not succeed or left no result, and a job or matrix part of a selected check that uploaded nothing, appear in the report as `broken` entries under `Incomplete evidence`. A failed job is incomplete because it may have stopped before every test ran; its results still count as results, and its failures as failures. Results of another revision or run are rejected. Absence is never a pass.

A cancelled workflow run builds no report. A job that is run again replaces its artifact only when it uploads one, so after a re-run whose upload failed, the results of the earlier attempt of the same revision still answer.

A retry within one run keeps one identity, so a test that failed and then passed counts as flaky. Runners, jobs and browsers keep separate identities.

## History

`next` saves the Allure history in the Actions cache, and a pull request reads it without saving. Runs of `next` take turns to restore and save it, so that none drops the entry of another. Its order is the order in which the report jobs ran, and a run that is run again adds another entry. The cache can be evicted, so history is a trend aid, not a record. It keeps the last 20 runs; one run of every check adds about 12 MB before compression.

A run of `next` holds only the test checks that its push selected. The name of its report lists them, and a trend across runs that selected different checks compares different sets of tests.

The `Test report` job removes the Google Analytics script that Allure puts in the report. A report that you generate locally still has it.

## Published report of `next`

After the `CI` workflow of a push to `next` ends, the [`Publish report`](../../../.github/workflows/publish-report.yaml) workflow publishes the report of that run with GitHub Pages:

| URL                                                          | Content                                     |
| ------------------------------------------------------------ | ------------------------------------------- |
| `https://taskmigo.github.io/taskmigo/allure/`                | The report of the newest published run      |
| `https://taskmigo.github.io/taskmigo/allure/provenance.json` | Its revision, run, attempt, totals and gaps |

The repository is public, so the site is readable by **anyone, without signing in**, unlike the artifacts. It holds only what [`collect` keeps](#what-may-be-uploaded), and it shares the `taskmigo.github.io` origin with the other sites of the organization.

### Set up

Every eligible push publishes. The repository needs these settings:

1. In **Settings > Environments > github-pages**, create the environment if it is absent and allow deployments from `next` only. This rule alone stops a workflow of another branch from deploying once step 2 is done.
2. In **Settings > Pages**, set **Source** to **GitHub Actions**. Each deployment replaces the whole project site, so nothing else may be published from this repository. This ends a build from a branch, such as the Jekyll build of `next`; check first that nothing it served is still needed.
3. Add a tag ruleset that forbids a tag named `next`.

### What gets published

- Only a CI run of a push to `next` of this repository, on a commit that the branch holds. Pull requests, tags, forks and other branches never deploy, and their reports stay artifacts.
- A run with failed tests or incomplete evidence too: the failures and the `Incomplete evidence` entries stay visible. A cancelled run, and a run whose push selected no test check, publish nothing.
- Never an older report over a newer one. Publications take turns and compare the CI run number and attempt with the published `provenance.json`. A publication keeps its turn for ten minutes after it deploys, until no cache serves the previous report. Running the publication again is safe.
- Only the latest report. The retention of the CI artifacts does not change, but the [`Cleanup`](../../../.github/workflows/cleanup.yaml) workflow deletes runs, and so their artifacts, after two days, and caches that a day did not read, the history among them.

### Limits

- The publication fails when the site does not serve the deployment in time; run it again. One that is cancelled by hand gives up its turn early, and a waiting one can then read the previous report.
- A job that is run again more than a day after its first attempt can publish a report with less evidence, because the results of the jobs that did not run again are kept for one day. They show as incomplete.
- The site serves the HTML and scripts that CI of `next` uploaded, without checking them again. Code that runs in that CI, dependencies included, can change what is published, on an origin that the organization's sites share.
- Test names are masked with the text rules only, and failure messages also with the rules for URL queries. Neither finds a secret of another shape.

The summary of the `Publish report` run links the site after it checked that the site serves this run, and always links the report artifact. A failed publication changes no check of CI.

### Troubleshooting

| Symptom                             | Action                                                                                            |
| ----------------------------------- | ------------------------------------------------------------------------------------------------- |
| The job is skipped                  | The run was no push to `next`, or was cancelled.                                                  |
| `Set Settings > Pages > Source`     | Do step 2 of [Set up](#set-up).                                                                   |
| The published report stays          | The summary says which newer run is published, or that this run had no result.                    |
| The report artifact cannot be found | The `Test report` job failed, or the artifact expired or was cleaned up. The next push publishes. |
| The site does not serve the report  | Run the failed job again, and check the `github-pages` deployment.                                |

To stop publishing, disable the `Publish report` workflow under **Actions**. The site keeps its last report until you unpublish it under **Settings > Pages**.

If the site shows a secret, revoke the secret first. Then disable the workflow, unpublish the site, and delete the `allure-history-*` caches and the artifacts of the runs that hold it: the history would bring it into later reports.

## Read it locally

```bash
pnpm exec allure open <downloaded-artifact>/allure-report
```

`allure-evidence.json` in the same artifact holds the revision, the manifests, the gaps and the totals for tools.

## Evidence of a Test Case

The report answers what ran. Whether one Test Case is proven also depends on the catalogue, on [native discovery](test-traceability.md#how-references-are-listed) and on Quality Control. `repo cases evidence` joins them without repeating the Allure report:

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

The Quality Control record is written only by [independent Quality Control](independent-quality-control.md): `{"sha": "<reviewed SHA>", "verified": ["TICKETS-TC-0001:<fingerprint>"]}`. It holds for that revision and that version of the case. For a pull request, Quality Control records the head that it reviewed, which matches the `headSha` of the results. Passing tests and `@automated` are not Quality Control verification. The file is not signed: treat `verified` as a pointer to the Quality Control report, not as proof that a review happened.
