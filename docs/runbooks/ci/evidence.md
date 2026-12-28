---
type: Runbook
title: "Reading CI evidence"
description: "Interpret exact-head CI checks and diagnostic artifacts."
tags:
  - ci
  - verification
---

# Reading CI evidence

CI is executable evidence about a specific revision and environment, not a general judgment about a pull request. Use this guide to find the meaningful failure information without reading thousands of lines or making a speculative change. The [contribution guide](../../../CONTRIBUTING.md) and [repository instructions](../../../AGENTS.md) remain authoritative.

## Start with the exact revision

Identify the PR head SHA, base branch, workflow run and attempt. Inspect failed jobs and their first meaningful failing step. A green result for an older head cannot certify a new push, except a check that the Change impact log names as passed before with the same inputs. A pending or cancelled run is not a pass. In the central CI workflow, inspect the Change impact logs and CI gate: a job not selected by the plan must be skipped, and every selected job must succeed. Check the actual required checks.

## Find the diagnostic owner

- [Formatting](../../../.github/workflows/formatting.yaml) runs the repository formatter and produces the canonical `formatting-patch` artifact if tracked files change. Apply the complete patch to its matching revision; review it before pushing.
- [Server](../../../.github/workflows/server.yaml) builds and tests the Gradle project. For a build failure, inspect the failed task and `server-build-log-<run_id>-<run_attempt>` artifact. The web application's tests run in their own part, whose artifacts end in `-web-tests`. The OpenAPI snapshot verification step is separate: a stale snapshot produces `generated-openapi-<run_id>-<run_attempt>`, containing the generated contract rather than an error log. The `server-gradle-profiles-<run_id>-<run_attempt>` artifact contains Gradle HTML timing reports for the build and snapshot generation. Compare configuration time, task execution time, task cache outcomes and total job duration, including cache transfer, across matching cold and warm runs. The accompanying `test-class-timings.csv` is derived from Gradle's JUnit XML reports and ranks test classes by elapsed time, with test outcome counts but without test output or assertion messages. Use the class timings to prioritize investigation of Spring context startup and fixture costs; elapsed class time alone does not isolate either cost. For tests using the resettable PostgreSQL fixture, the same CSV records the number and summed milliseconds of successful template creations and database resets, extracted only from explicit timing markers in JUnit output. The `postgres-reset-phases.csv` report preserves one row per successful reset with an explicit `template_captured` flag (1 for initial capture, 0 for later replacement) and microsecond timings for validation/pool suspension, initial eviction, template preparation, admin session/statement acquisition (connection creation only when needed), synchronous backend drain (including observed backend count), DROP, CREATE, final eviction and pool resume. Asynchronous Hikari eviction may leave PostgreSQL backends briefly alive; DROP and positive-timeout pg_terminate_backend can then wait for PostgreSQL's 100 ms polling interval. The fixture signals with zero timeout and checks for backend disappearance with a bounded 1 ms polling interval. Measure drain plus DROP and total latency together, not DROP alone; the polling budget is not a hard network deadline. Total time includes those phases and admin resource cleanup, but not logging or the next application checkout/query. The legacy reset count includes capture-only requests (zero replacement milliseconds); the phase total includes capture and pool operations. Filter by `template_captured` rather than testing whether `template_us` is zero, since even a no-op template check may take measurable microseconds. Count actual replacements separately from successful reset requests. For an explicit storage experiment, run `./gradlew :testing:postgres:postgresResetBenchmark` from `server/` on a compatible Linux Docker runner. Inspect the JUnit XML report under `testing/postgres/build/test-results/postgresResetBenchmark/` for `TASKMIGO_POSTGRES_BENCHMARK_SAMPLE` (storage, strategy, round, sample, reset and reconnect/query microseconds) and `TASKMIGO_POSTGRES_BENCHMARK_CONTAINER` (storage, strategy, round, setup microseconds, baseline bytes, allocated KiB, cgroup peak bytes or -1, filesystem). The benchmark is excluded from the ordinary test task and CI timing CSVs. It uses fresh containers in counterbalanced order with the canonical Flyway baseline, not a complete Web workload. End-of-run allocation is not peak storage and individual cgroup peaks are not simultaneous host consumption. The portable local defaults are volume and WAL_LOG; Linux CI uses bounded tmpfs and FILE_CLONE via `TASKMIGO_TEST_POSTGRES_STORAGE` and `TASKMIGO_TEST_POSTGRES_CLONE_STRATEGY`. Server CI enables task-output caching in a directory separate from the shared dependency cache; tests execute on every run and OpenAPI generation explicitly disables the build cache. The sequential build and snapshot invocations reuse the job-local Gradle daemon on the disposable runner. Compare startup and total job time, and keep the snapshot invocation separate. Checkstyle retains its normal classpath and rules; changes in application build metadata can invalidate cached checks even when source files are unchanged. Server and Client CI share the pnpm store cache key for the client lockfile and mise lock. Server installs with `--frozen-lockfile --prefer-offline` to prefer verified local packages while retaining normal fetching on a cache miss. Include cache restore/save and installation in timing comparisons; the primary benefit is reducing registry-related delays, not necessarily improving the fastest run.
- [Traceability](../../../.github/workflows/traceability.yaml) lists the Test Case references with each test runner and compares them with the catalogue. The [traceability standard](../../engineering/standards/test-traceability.md) explains its result codes and prerequisites.
- [Qodana](../../../.github/workflows/qodana.yaml) analyzes server source. Distinguish startup, import and report-generation failures from actual source findings. Use the failed-run `qodana-results-<run_id>-<run_attempt>` artifact (`qodana-results.json`) when available; successful runs intentionally have no diagnostic artifact or job-summary payload. Follow the applicable repository rules; do not add suppressions or change analysis policy to hide a defect.
- Authorization JMH benchmarks are opt-in local measurements, not a CI or release prerequisite. From `server/`, build the benchmark with `./gradlew :benchmarks:authorization:jmhJar` and run the resulting JMH jar with the desired workload and profiling options.
- [UI Visual](../../../.github/workflows/ui-visual.yaml) uploads `visual-review` and separate `visual-network-traces` artifacts: one for each capture shard, ending in its number, and one without a number for a reproduction. The screenshots, resource samples and Playwright blob report of one shard are in `visual-capture-<shard>`. For navigation/auth failures inspect the failing test's Playwright trace and the matching pass's OIDC JSONL requests/redirects before modifying code. The [visual fixture guide](../../../e2e/visual/backend/README.md) explains trace retention, scope and correlation. The network artifact contains unredacted synthetic data only; it is not included in the published visual review. The review summary distinguishes capture failures from skipped or incomplete comparison. Inspect `capture-report.json` for browser-test failures and `report.json` for comparison outcomes. A missing candidate is not proof of a visual regression or publication failure; partial candidates remain reviewable.
- [Kubernetes integration](../../../.github/workflows/kubernetes-integration.yaml) verifies deployment-level behavior. Identify whether the failure occurred during deployment, readiness, test execution or reporting before changing application code. Preparation streams prefixed command logs and 30-second heartbeats; inspect the Job Summary for individual task timings and the first failure. The preparation runner bounds Kind cluster startup at eight minutes, E2E setup at five, image build at fifteen, and service preparation at five, within a twenty-minute shared deadline and thirty-minute limit of each part. The workflow step allows one additional minute for process termination and diagnostics. The cluster is created by `task kubernetes:cluster:create` from a Kind node image pinned by tag and digest in the Taskfile, so Kind verifies the image content; a Kind or node image change requires reviewing the new digest. A bounded retry covers a failed creation, but registry availability is not guaranteed. Only explicitly retryable dependency downloads and repeatable image builds may retry recognized transient network failures, at most twice within the original task deadline. Typechecks, scenario tests and deployment are not retried. On failure, active subprocess groups receive TERM followed by KILL; the dependent services task does not start if cluster creation failed. This does not replace Docker or runner-owned cleanup for external daemons. [CI #625](https://github.com/taskmigo/taskmigo/actions/runs/49208354231) exposed the former buffered-log stall; the [preparation tests](../../../.github/ci/integration/task-runner.test.mjs) exercise live output, deadlines, dependency ordering, cancellation and retry classification.

See [Server measurements](../../evidence/ci-performance.md#server-performance-evidence-december-2026) for benchmark conditions and historical timings.

For exact artifact retrieval and agent-side triage, follow the [CI runbook](README.md). Use the workflow at the failing revision to confirm what evidence actually exists; names and report delivery can change over time.

## Gradle project layout and Docker builds

When adding a Gradle subproject, update the explicit build-script COPY list in [server/Dockerfile](../../../server/Dockerfile) before the dependency-resolution layer. Every project included by settings.gradle.kts must exist during Docker configuration, including test-only projects. Test-only fixture source is not needed for production bootJar targets; do not package its classes or dependencies in the application runtime.

## Prevent stale generated artifacts

A generated contract is a direct consumer of its generator inputs. Identify affected outputs during planning, not after
a test failure. For example, [PR #343](https://github.com/taskmigo/taskmigo/pull/343) changed Ticket API contracts
but did not synchronize the tracked OpenAPI snapshot. The
[Server run 46161133201](https://github.com/taskmigo/taskmigo/actions/runs/46161133201) completed build/tests before
snapshot verification exposed the drift. The canonical artifact repaired the output, but proactive generation would
have made that dependency explicit earlier.

For changes that can affect Taskmigo's OpenAPI contract, run the same generator used by the
[Server workflow](../../../.github/workflows/server.yaml) from the repository root:

```sh
cd server
./gradlew --no-daemon --console=plain :apps:openapi-generator:generateOpenApi
git diff -- apps/web/src/main/resources/static/api/docs/openapi.yaml
```

Review the snapshot diff and synchronize the file with the implementation. Include applicable downstream generated
outputs only when the repository actually has them and provides a canonical generator. Review the authored
specification, configuration guide and hand-written SDK consumers as separate dependencies.

When no local runner is available, record the generation as pending and identify the existing CI job before a draft
evidence-collection push. The Server workflow currently runs generation after a successful Gradle build; earlier
build failures can therefore prevent the artifact from existing. Resolve those blockers first. When snapshot
verification reports drift, use the exact-head `generated-openapi-<run_id>-<run_attempt>` artifact and follow the
[OpenAPI snapshot procedure](README.md#openapi-snapshot-artifact). Replace the tracked
snapshot exactly, verify the resulting diff and blob bytes, and re-run required verification on the synchronized head.
Do not fabricate output, reuse an older run's artifact, or skip verification. A session without a local workspace may still need
a second CI cycle; the improvement is that the dependency is planned and handled at the earliest actionable point.

## Example: formatter reports unrelated files

Repository-wide formatting checks can report a file outside the intended change. Before applying a repair, inspect the emitted patch and compare the affected preimages with the base branch. If the same preimage already exists on the base branch, the formatting difference was not introduced by this PR.

Apply the canonical patch as required, and keep an unrelated baseline repair separately reviewable rather than describing it as a feature change. Do not change formatter configuration merely to make the check green.

This occurred during the [AI tooling rollout](https://github.com/taskmigo/taskmigo/pull/345): four existing Java files were reported by Formatting even though the initial engineering-tooling change touched no server source. The canonical patch established the exact repair, and comparison with the base revision identified the pre-existing drift.

## Closing a verification loop

Batch related repairs, run the affected verification according to repository rules, and re-anchor to the new head after pushing. Re-check all required results before requesting review. When local execution or an artifact is unavailable, record the limitation and the remaining check rather than claiming success.

If a failure exposes a reusable design invariant or recurring diagnostic trap, add the explanation to the owning guide or propose a deterministic check. Do not copy the entire failure log into the knowledge base.

## Central verification

[CI](../../../.github/workflows/ci.yaml) and [CI Retarget](../../../.github/workflows/ci-retarget.yaml) invoke the same [verification graph](../../../.github/workflows/ci-verification.yaml) for relevant events under distinct workflow identities. The graph plans verification once and runs reusable workflows in
parallel. The [impact policy](../../../.github/ci/impact.mjs) hashes the [input files](../../../.github/ci/inputs.mjs)
of each check in the verified commit and in the one that it is compared with, and selects the checks whose hashes
differ. Shared CI inputs and unknown files belong to every check, and an unavailable revision selects all of them. So does a retarget whose merge commit still has the old target.
Version and Formatting always run.

The gate of a pull request also saves the hashes that passed, even when a newer push cancels the run, and the next run
of the same pull request leaves out a check whose hash is among them. GitHub shows a cache of a pull request to that
pull request only. The gate records a check only when it passed, so a failed one always runs again.

Incident [#479](https://github.com/taskmigo/taskmigo/issues/479): the broad GitHub configuration glob classified
Dependabot configuration as shared even when every application filter was false. Keep shared verification as the
default for GitHub configuration, and exclude only named inputs that have independently applicable owner checks.
Central orchestration, release and provenance controls and unclassified paths retain full verification. Before it
plans the real revision, the planner tests the lists on synthetic commits, including narrow configuration, mixed and
unknown paths.

The CI gate validates the selection and requires success from the planner and every selected job. Only unselected jobs may skip.
A missing, cancelled, failed, or unexpectedly skipped selected workflow fails the gate. Native GitHub checks show the result; the gate does not publish an aggregate Job Summary or a custom commit status. Change Impact records its selection and reason in the step log. Artifacts retain their existing names and are attached to the verification run; job names include their reusable workflow caller. Existing manual Qodana and issue-comment checkpoint entry points remain independent.

The maintainer reviews the native CI results before merge; the ruleset of `next` requires the CI gate. CI Retarget uses its own suite and the actual retarget event revision; do not mistake a metadata-only skip for verification evidence. Release qualification accepts either the complete historical or routed CI push job namespace, never a mixture; CI Retarget is not release evidence.

## YAML formatting and validation

Oxfmt is the canonical formatter for authored YAML. Prettier remains the formatter for Java only. The [yamllint configuration](../../../.yamllint) must accept
canonical formatter output; do not alternate between incompatible formatter and linter repairs. A one-space inline
comment is valid, and quoted strings are permitted regardless of whether quoting is necessary. Oxfmt preserves
valid scalar quotation, so requiring or forbidding quotes in yamllint would create a conflicting style policy.

The remaining rules were reviewed by responsibility. Keep duplicate-key, undeclared-alias and ambiguous-boolean
checks; preserve explicit document-start and block-mapping conventions because formatting does not enforce them.
Existing compatible whitespace, indentation and punctuation checks remain as defense in depth, including for
extensionless YAML configuration that the root formatter does not necessarily discover. Already disabled rules
remain disabled, and existing file exclusions and generated-artifact ownership are unchanged.

The [YAML workflow](../../../.github/workflows/yaml.yaml) checks the repository and exercises a valid inline-comment
and quotation example plus negative cases for duplicate keys, undeclared aliases and ambiguous boolean values.
Review both Formatting and YAML on the same revision when changing either tool or its configuration.
