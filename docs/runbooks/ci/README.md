---
type: Runbook
title: "GitHub pull requests and CI runbook"
description: "Pull request delivery, verification and CI troubleshooting."
tags:
  - ci
  - delivery
---

# GitHub pull requests and CI runbook

Use this workflow for PR implementation, CI triage, and final verification.

Goal: find the earliest actionable failure, fix all known failures together, and avoid redundant GitHub operations.

## Bug-fix reproduction gate

Before changing production code for a bug:

1. Record the exact current SHA of the target branch (normally `next`). The issue's reported SHA and old branches are history only.
2. Reproduce on that SHA with a test, request, benchmark or deterministic trace at the real failure boundary; encode measurable invariants (query count, status, race, persisted state). Reading code is not reproduction. Without local execution, one temporary draft reproducer push is allowed; then finish analysis, implementation and preflight before the next push.
3. If it reproduces, capture the failure first; the regression test fails before and passes after, and stays in the fix.
4. If not, add no speculative fix. Find the change that fixed it, then update or close the issue with the evidence and fixing PR, or state that attribution is uncertain.
5. State the reproduction SHA in the issue or PR when useful, and keep pre-fix failure evidence separate from post-fix verification.

## CI concurrency ownership

CI and CI Retarget share one per-PR verification concurrency group; pushes use their run ID. CI handles PR changes and pushes to `next`, never metadata edits. CI Retarget owns `edited` events and calls the same verification graph only when `changes.base` is present; metadata-only events use a separate group and skip that caller. Reusable verification workflows declare no workflow- or job-level concurrency, including transitive calls: called workflows inherit the caller's `github.workflow` name and group names are case-insensitive. The Change impact concurrency test rejects added declarations. Keep workflow identities separate, not just job names (incidents [#507](https://github.com/taskmigo/taskmigo/issues/507), [#488](https://github.com/taskmigo/taskmigo/issues/488)).

`CI gate` succeeds only when the planner and every selected workflow succeed; only unselected jobs may skip. Read native job results and planner logs, not aggregate summaries or custom statuses. The ruleset of `next` requires the gate. Keep it intact.

## What a run verifies

- A check runs when a file that it depends on differs from the target branch, or on `next` from the previous push. [inputs.mjs](../../../.github/ci/inputs.mjs) lists the files of each check. A file that no list names runs every check.
- A push to a pull request does not repeat a slow check (Client, React Doctor, Server, Traceability, UI Visual and Kubernetes Integration) that already passed in that pull request with exactly the same files, compared with the same files of the target branch. Qodana scans the head commit itself, so its result is never reused. The `Change impact` log lists the checks that it reused. A run on `next` reuses nothing.
- A change that can affect the end-to-end tests runs them in Sandbox in its pull request, and in Sandbox and Production on `next`. A defect that needs two pods, several nodes or Redis Sentinel therefore shows up only after the merge: read the run on `next` after merging such a change. A release needs both results.
- A Kubernetes Integration part runs the [smoke set](../../../e2e/README.md#smoke-set) first. When it fails, the other scenarios of that job do not run, and the report holds only the smoke scenarios of that part: fix the failure first. The full run leaves the smoke scenarios out, and the merged report of the environment holds both. The `isolated` part has no smoke scenario.

## Parts of a slow job

A slow job is divided into parts that run at the same time, so a run takes as long as its slowest part. A division never drops a check: each part names the tests that it leaves to another one, and the final job requires every part.

| Workflow               | Parts                                                                                                                                                                                                                                                                         | Verdict                                                                                   |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Kubernetes Integration | `isolated` runs the scenarios that measure time or stop pods and Redis, `scenarios` all others. [scenario-parts.ts](../../../e2e/scenario-parts.ts) divides them. Each `run E2E` job deploys its own cluster and names its part. Sandbox is not divided, so its part is `all` | `Production (2 pods): report E2E` and `Sandbox (1 pod): report E2E`, which deploy nothing |
| UI Visual              | Three `Capture` shards                                                                                                                                                                                                                                                        | `Capture and compare` compares all screenshots                                            |
| Server                 | `Web tests`, and `Build and other tests` for every remaining Gradle task                                                                                                                                                                                                      | `Build and test`                                                                          |
| Client                 | `Chromium 125`, `Firefox 137` and `WebKit 17.4`, and outside pull requests also `modern Chromium`, `modern Firefox` and `modern WebKit`; each Chromium part with the Storybook stories                                                                                        | None: every part is a check of its own                                                    |

Read a failure in the part that failed; the verdict only repeats it. The release qualification requires the names of the Kubernetes and Server verdicts, so keep them when the parts change. Add a part only when it shortens the slowest job: every part repeats the setup, and runs that overlap share a [limit of 20 jobs](../../evidence/ci-performance.md#waiting-time-of-a-pull-request-2628-december-2026).

## Repository cleanup

The [Cleanup workflow](../../../.github/workflows/cleanup.yaml) owns repository cleanup jobs. Add new cleanup jobs there rather than creating standalone workflows. All jobs run on an hourly schedule or on manual dispatch. GitHub can delay or skip scheduled runs, so caches and visual review branches of a closed pull request can remain for several hours. Each job owns its permissions and concurrency.

## Core rules

### Evidence

- Anchor every decision to the current PR head SHA; re-read it after each push and discard older conclusions. Never call a PR green from an earlier commit.
- Query cheap to expensive: head SHA, runs, jobs, steps, failing log or artifact. Project only needed fields. No full diffs or issue histories for status, no logs of successful or running jobs.
- A completed failure is actionable while slower jobs run. Collect all failures of that SHA before editing.
- After a timeout or oversized response, use a narrower call; retry the identical call at most once, only for a likely transient.

### Commit ownership

- A **problem** is one independently reviewable defect or repair concern, not an issue ticket. One problem = one final commit, including its tests, formatting and CI or review repairs.
- When CI finds a defect in a problem commit, rewrite that commit and replay later ones. No `fix CI` or `format` commits, unless pipeline infrastructure is itself the problem.
- Never merge independent problems into one commit, or split one into production, tests and fixes. If a change fits no single problem, find the repair boundary first. Defer adjacent improvements.
- Run the smallest relevant local checks and push once per coherent problem update.

### Anti-stall budgets

- One status snapshot per head SHA after a push; a second in the same turn only after useful other work or a user request. Never two consecutive status-only queries. No sleeps or busy-waiting; if nothing is actionable, report status and stop.
- At most two automatic CI repair pushes after the initial push in one user turn, then report the blocker.
- Never poll runs of an old SHA.
- Before re-running CI, decide whether the failure is deterministic; retry only the flaky job when supported.

### Maintainer CI confirmation

When the maintainer says all required checks passed for the current PR, stop polling and finalize bookkeeping. This is a maintainer override: record that the evidence is their confirmation, only what they confirmed, with no invented run IDs or results. Re-query only if asked, the head changed, evidence conflicts, or another task needs run data.

### PR body

- Build Summary and Changes from the diff. Follow the [PR template](../../../.github/pull_request_template.md), which also owns the Root Cause Analysis requirements. Update it after the implementation stabilizes and after any repair that changes the diagnosis or cited code.
- Before replacing a body, capture closing directives (`close(s/d)`, `fix(es/ed)`, `resolve(s/d)`, all issues, keeping `owner/repo#n` form). Reinsert them after the Summary, re-read and repair any loss. A plain mention does not close an issue. Remove one only if no longer true or on request.

### Change freeze

After the implementation works, do one self-review and one direct-consumer scan, then freeze. Afterwards change the head only for a CI failure, blocker, required integration gap, maintainer request or material new evidence.

## Pre-CI preflight

`mise exec -- pnpm run repo preflight` runs the quick CI checks on the current commit: whether every change is committed, whether the branch is up to date, version, commit messages, changelog fragment, formatting, Markdown, YAML, policy and CI contracts. The `pre-push` hook runs it for every push of the current branch and stops a push that CI would reject. Fix everything it reports, then push once. The formatting check needs the [client dependencies](../../../CONTRIBUTING.md#verification) installed.

- For a stacked pull request run `pnpm run repo preflight --base-ref <parent branch>` and push with `--no-verify`, because the hook compares with `next`.
- Push work in progress that has no pull request yet with `--no-verify` too.
- The knowledge metadata check and the DESIGN.md lint run only in CI. Spotless and Checkstyle need Gradle, so they are not part of the preflight either. After a Java change also run `./gradlew spotlessCheck checkstyleMain checkstyleTest` in `server/`, or say that CI has to verify it.

Before the PR or final CI cycle, especially without a local runner:

1. Search references to removed, renamed or extended symbols and schema contracts.
2. Check direct consumers of changed contracts: switches, serializers, persistence binders, translators, generated artifacts, API docs, tests.
3. Check compile-sensitive sites: method references, generic functional interfaces, derived query names, constructor injection, moved imports.
4. Check new packages against architecture rules.
5. Apply formatter output instead of using CI as formatter.
6. Do not claim local validation for static inspection.

## CI triage

1. Capture PR, base, head branch and head SHA.
2. List that SHA's runs (id, name, status, conclusion). Sort into actionable (failed, timed out, unexpectedly cancelled), done and pending.
3. For each actionable run: failed jobs, their steps, first meaningful failing step, then a small error window from the log only if needed. Gather all causes before editing.
4. Use the fast path below. After pushing, start again from step 1; run no new design work while CI is pending.

| Check            | Fast path                                                                                                                                                                                                |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Formatting       | [Patch artifact](#formatting-patch-artifact) from the exact head before any manual edit                                                                                                                  |
| Markdown / YAML  | Read file, line and rule; fix all reported files at once                                                                                                                                                 |
| Server / Java    | [Gradle log](#gradle-log-artifact) or [OpenAPI snapshot](#openapi-snapshot-artifact). Identify the category (compile, Checkstyle, NullAway, test, architecture, packaging) and fix that diagnostic first |
| Qodana           | [Results artifact](#qodana-results-artifact), rules below                                                                                                                                                |
| Kubernetes / E2E | Find the stage (setup, deploy, readiness, Helm, browser, upload); prefer the report artifact; do not delay earlier fixes                                                                                 |
| Performance      | Read the threshold result; separate infrastructure failure from regression                                                                                                                               |

**Component tests:** a job that hangs fails at its `timeout-minutes`. The newest `[test files] not finished` report in its log names the files that had started and not finished, with their projects ([#781](https://github.com/taskmigo/taskmigo/issues/781)). Find the cause in that file before you run the job again. `no file is running` means that the run stopped between files, so the log cannot name one.

**Qodana:** the failed run's results JSON is primary; no job-summary payload exists. An empty array means no findings; missing results suggest tooling failure. Classify bootstrap, import, classpath, cache and report failures apart from findings; group by rule and cause; fix systemic causes at their owner. Never change workflow, profile, threshold, exclusions, suppressions or uploads, connect Qodana Cloud, or rerun to extract diagnostics or pass CI. Code scanning and SARIF are secondary: success does not prove zero findings, and aggregate counts do not give file or line. If only counts exist, fix only when rule semantics and counts strongly match the diff. For a supplied run URL, inspect it first and label it historical if older. For nullability, check `@NullMarked`, `@Nullable`, overrides, generics, test helpers and package moves; restore the contract.

If local Git cannot reach GitHub, do not retry it: use `gh api` and remote CI, and say which verification was remote.

## Pull request finalization

Mark verification complete only with a final current-head snapshot (every required check complete and successful, no hidden failed jobs, mergeability if relevant) or an explicit maintainer confirmation. Never tick "all required pipeline checks pass" while one is pending.

## Formatting patch artifact

See [Formatting patch artifact](formatting.md).

## Gradle log artifact

See [Gradle log artifact](gradle.md).

## OpenAPI snapshot artifact

See [OpenAPI snapshot artifact](openapi.md).

## Qodana results artifact

See [Qodana results artifact](qodana.md).

### Qodana cache and performance

See [Qodana cache and performance](qodana.md#qodana-cache-and-performance).

## Kubernetes integration cache and performance

Keep the local Docker Bake group independent from GitHub Actions. Integration CI uses the four loaded product images. A run on `next` also exports the reusable server compilation, server runtime and client source stages to the cache; a pull request only reads them, because the repository has one cache quota and its own copies would push out the ones that every pull request reads. The Gradle dependencies follow the same rule. Preserve the exact packaged revision, image version and revision labels, image size limits, Helm tests, browser E2E and failure diagnostics. Cache availability must never bypass those checks. BuildKit cache exports remain best effort; an unavailable cache must not prevent a correct build. Use only the stable v2 cache scopes.

Start the Kind cluster, image building and E2E preparation together; prepare PostgreSQL and Gateway services after cluster startup, then deploy the prepared images after all preparation succeeds. Keep the default BuildKit solver parallelism. The full browser E2E suite runs in two environments: **Sandbox** deploys one pod of each application and standalone Redis on a `single-node` cluster, and **Production** deploys two pods of each and Redis Sentinel on a `multi-node` cluster (one control-plane and two worker nodes). See [parts of a slow job](#parts-of-a-slow-job) for how each environment divides the suite. The node image is pinned by digest in the Taskfile; local development defaults to one pod on `single-node`. Use the pinned root mise toolchain and frozen pnpm installations, and always address the cluster through its explicit `kind-<cluster>` kubectl and Helm context. Keep system dependencies and Playwright browser installation mandatory. Before E2E, Production runs `task kubernetes:verify:distributed`, which requires the pods to run across more than one node.

See the [Kubernetes measurements](../../evidence/ci-performance.md#kubernetes-integration).
