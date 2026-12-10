# GitHub pull requests and CI runbook

Use this workflow for PR implementation, CI triage, and final verification.

The goal is not to "watch CI." The goal is to extract the earliest actionable failure, fix all currently known failures together, and minimize expensive or redundant GitHub operations.

## Native AI-DLC integration

When a native AI-DLC workflow is running, let its scheduled Build and Test and CI Pipeline stages own generic build/test planning and pipeline orchestration. Reuse current, matching execution evidence without producing duplicate stage artifacts or running a second generic lifecycle. This runbook owns Taskmigo's GitHub PR metadata, connector mutation discipline, actual current-head CI triage and canonical artifact recovery; native stage completion does not certify GitHub checks or permit merging. For Chat and connector-only work, follow this runbook directly. Never assume a native capability ran merely because the active profile can schedule it.

## Bug-fix reproduction gate

Before changing production code for a reported bug, establish whether the defect still exists on the latest target base branch.

1. **Re-anchor to the latest base revision.**
   - Read the current target branch (normally `next`) and record its exact SHA.
   - Treat the issue's original reviewed/reported SHA as historical evidence only.
   - Do not start from an old feature branch or stale issue snapshot when deciding whether a fix is still required.

2. **Reproduce before fixing.**
   - Reproduce the reported behavior against the exact latest-base SHA before making production changes.
   - Prefer an automated regression test, existing executable test, request, benchmark, or deterministic log/trace that exercises the real failure boundary.
   - When the issue already describes a measurable invariant (for example query count, status code, race behavior, or persistence state), encode that invariant directly in the reproduction.
   - Reading suspicious code is useful evidence but is not, by itself, a completed reproduction when the behavior can be executed.
   - When the reproduction test is a valid long-term regression test, keep it in the final fix rather than treating it as disposable scaffolding.
   - If local execution is unavailable and PR-triggered CI is the only practical way to execute the reproducer, one temporary draft/reproducer push is acceptable. Capture the failure evidence, then complete root-cause analysis, impact scanning, implementation, self-review, and preflight **before the next push**. Do not use remote CI as an interactive test runner for every implementation idea.

3. **Branch based on the reproduction result.**
   - **If the bug reproduces:** capture the failing evidence first, then investigate root cause and modify production code. The regression test should fail before the fix and pass after it.
   - **If the bug does not reproduce:** do not add a speculative or redundant production fix. Compare the issue's reviewed/reported SHA with the latest base, inspect the commits and pull requests that changed the affected behavior, and identify the PR that resolved the defect when evidence supports one.
   - If a prior PR already fixed the bug, update or close the issue with the reproducer result and the fixing PR reference instead of opening another implementation PR.
   - If the bug no longer reproduces but the fixing PR cannot be identified confidently, report that uncertainty explicitly; do not invent attribution.

4. **Preserve evidence in the bug-fix record.**
   - State the exact latest-base SHA used for reproduction in the issue/PR RCA when it materially helps reviewers.
   - For already-fixed bugs, link the fixing PR/commit and explain which changed invariant makes the old reproducer pass.
   - For still-reproducible bugs, keep the pre-fix failure evidence distinct from post-fix verification so a green final pipeline is not mistaken for proof that the original defect was reproduced.

## Dependency-aware CI selection

The [central planner](../../.github/ci/impact.mjs) uses the exact Git change range and the pinned
[paths-filter configuration](../../.github/ci/filters.yaml). Version and Formatting always run.
The final CI gate accepts only successful selected jobs and explicitly unselected jobs that skipped.

Keep global inputs (VERSION, root toolchain and package configuration, Taskfile, release artifacts,
CI planner, release policy, maintenance workflows and unknown shared paths) on full verification.
Known reusable workflow edits select their actual consumers: for example, Server workflow edits
also select Qodana and JMH because of the shared Gradle cache contract; Client workflow edits also
select Server and UI Visual because of the shared pnpm cache and authorization UI build contract.
AI-DLC verification covers workflow edits. Version test files select the unconditional Version job.
Release pull requests and invalid, incomplete or unclassified Git evidence still select all checks.

The Authorization performance job benchmarks the internal language project, not the authorization
business module. Its Gradle JMH compile/runtime project dependency closure is checked by
`verifyCiBenchmarkDependencies` before packaging the benchmark. Only explicitly independent
source trees are excluded; retain benchmark and language sources, build configuration, shared
toolchain inputs and unknown/new server paths. When project dependencies or non-classpath build
inputs change, update the selection policy, dependency check and fixture expectations together.
Never infer independence solely from a module name or skip a benchmark because its last run passed.

The YAML workflow exercises the actual pinned paths-filter action with isolated Git fixtures and
checks the resulting selections, including mixed and unknown changes. Keep those fixtures in
sync with the consumer contract. The planner's Node tests separately enforce exact evidence,
full fallback and gate completeness. A planner or filter change itself requires full CI.
Measure savings on representative subsequent PRs, not on the planner-change PR itself.

### End-to-end scenario review

Use a disposable same-repository draft PR with head `ci/review/<campaign-number>/<scenario>` and
a direct-parent target containing the candidate planner. The
[independent scenario registry](../../.github/ci/scenario-review.mjs) declares exact paths and
expected results; add the one scenario-specific Changie fragment defined there. Do not merge
these PRs. Use harmless test-source, comment or documentation changes for positive cases.

The opt-in Review CI scenario job runs after the actual reusable checks and CI gate, compares
their conclusions and planner selection against the registry, and independently confirms the
completed gate through the exact Actions run-attempt API. Inspect its PASS/FAIL job summary,
including the recorded head, base and attempt. A missing result, unexpected skip or execution,
incorrect revision range, or mismatched gate fails review. Ordinary PRs do not allocate a runner
for this review job. For gate-failure, Version must fail deliberately, CI gate must reject the
run, and the review job itself must succeed; the overall CI run is intentionally red.

Use the registry for a campaign when the selection contract changes, not for every ordinary PR.
Close the draft scenario PRs after collecting evidence, retaining immutable run links in the
implementation PR. Do not create fake release branches or change version metadata to test release
fallback; the planner contract covers release events. Keep the Gradle closure check and its
negative-case expectations separate from routing review.

## Core rules

1. **Anchor every CI decision to the current PR head SHA.**
   - Read the PR head SHA before checking workflow state.
   - Fetch workflow runs for that SHA.
   - After every push, re-read the head SHA and discard conclusions from older SHAs.
   - Never declare a PR green from runs attached to an earlier commit.

2. **Query from cheapest/smallest signal to most expensive signal.**
   - PR head SHA -> workflow runs -> jobs -> steps -> failing-job log/artifact.
   - Do not fetch the full PR diff merely to check CI status.
   - Do not download logs for successful or still-running jobs.
   - Do not dump large API responses into agent context; project only the fields needed for the current decision.

3. **Fail fast on completed failures.**
   - A failed fast job is immediately actionable even while slower jobs are still running.
   - Investigate all completed failures visible in the same snapshot before editing code.
   - Do not wait for Kubernetes/E2E/performance jobs to finish before fixing an already-failed formatting, compilation, static-analysis, or unit-test job.

4. **Batch fixes and implementation discoveries without crossing problem boundaries.**
   - Collect every currently known failure from the same head SHA.
   - Before pushing, also complete the bounded self-review and direct-consumer/adapter impact scan for the selected change.
   - Here, **problem** means one independently reviewable defect, finding, behavioral gap, or coherent repair concern. It does **not** mean a GitHub Issue ticket.
   - A single GitHub Issue may describe multiple independent problems. When those problems can be reviewed and understood independently, preserve them as separate final commits even though one PR closes one ticket.
   - Preserve a one-to-one final-history boundary: **one problem = one final commit, and one final commit = one problem**.
   - Keep implementation, regression tests, formatting, and CI/review repairs for the same problem together in that problem's final commit.
   - **Rewrite the owning problem commit when CI exposes a defect in it.** Do not append a standalone `fix pipeline`, `fix CI`, `format`, or similar repair commit when the failure was caused by an existing problem commit. Amend/recreate that problem commit with the repair included; if it is not the tip commit, replay its descendant problem commits unchanged on top of the corrected commit.
   - The final review history must not preserve both a known-broken problem commit and a later commit whose only purpose is to repair that breakage. Reviewers should see the corrected problem commit as if it had been implemented correctly in the first place.
   - A standalone pipeline/CI commit is appropriate only when the pipeline infrastructure itself is the independent problem being intentionally changed, not when CI merely detects a defect in product/test code owned by another problem.
   - Never combine independent problems into one commit merely because they were reported in the same GitHub Issue or fixed in the same PR.
   - Never split one coherent problem into artificial commits such as "production code", "tests", "formatting", or "review fixes"; those pieces are not independently meaningful repairs.
   - If a change cannot be assigned cleanly to one problem, do not hide that ambiguity in a broad commit; first identify the actual repair boundary.
   - Defer adjacent improvements that are not required to solve the current problem or prevent a regression introduced by its fix.
   - Run the smallest relevant local checks when a local workspace is available.
   - Push once per coherent problem update, then start a fresh SHA-anchored CI cycle.
   - Avoid one-failure/one-commit loops and one-self-review-finding/one-push loops inside the same problem unless later failures were genuinely hidden by earlier execution evidence.

5. **Never busy-wait for CI.**
   - Do not use long blocking wait/sleep operations.
   - Do not repeatedly request the same in-progress status with no intervening work or new signal.
   - If only in-progress checks remain, use the current turn for useful work: code review, diff inspection, PR documentation, or validation of already-completed jobs.
   - If there is nothing actionable, report the exact current status rather than spinning on GitHub.

6. **Treat tool timeout as a query-design problem first.**
   - After an expensive request times out or returns an oversized/truncated payload, do not immediately repeat the same request.
   - Switch to a narrower endpoint or smaller resource.
   - Retry the identical expensive operation at most once, and only when there is evidence the failure was transient.

7. **Use hard anti-stall budgets, not judgment alone.**
   - For one head SHA, take at most one immediate workflow-summary snapshot after a push.
   - A second snapshot in the same user turn is allowed only after useful non-polling work has occurred or the user explicitly asks for fresh status.
   - Never issue two consecutive status-only queries that can return the same in-progress state.
   - Perform at most two automatic CI repair pushes after the initial implementation push in one user turn. If the current SHA is still not green after those repair cycles, stop tool activity and report the exact blocker/status instead of continuing to spin.
   - Once a new head SHA exists, do not poll workflow runs or jobs from an older SHA. Old completed logs may be consulted only if they were already known to contain a concrete diagnostic that still applies; they are never current-state evidence.

8. **Bound GitHub connector mutation batches.**
   - Never create one GitHub blob per file in an unbounded loop for a multi-file change.
   - Prefer one `create_tree` operation with inline file content for a focused multi-file edit.
   - If the payload is too large, chain a small number of tree updates and create one final commit for the current problem/change unit.
   - Keep a single Code Mode orchestration block to roughly 10 awaited GitHub connector calls or fewer. If more operations are genuinely needed, split them into intentional batches with a checkpoint between batches.
   - Do not print raw large API payloads into context. Parse and project only the fields or error window needed for the next decision.

9. **Treat explicit maintainer CI updates as stop signals.**
   - If the maintainer explicitly says all required pipeline/checks have passed for the current PR, stop automated CI polling immediately.
   - Do not issue another status-only workflow/run/job query merely to reconfirm the maintainer's update.
   - Process the interruption before any further CI calls: update PR verification/checklists or tracking state that can now be completed, then report the resulting state.
   - Re-query CI only when the maintainer explicitly asks for independent verification, the PR head changed after the maintainer's update, existing evidence directly conflicts with the update, or exact run data is required for a different concrete task.
   - A maintainer update does not authorize inventing details such as run ids, timestamps, or per-job results. Record only the state they actually confirmed.

10. **Document a reviewer-friendly root cause analysis for every bug fix.**
    - Once the defect is understood and fixed, update the pull request with a detailed Root Cause Analysis before finalization.
    - Write for a reviewer who understands the product/domain but may not know the affected implementation. Do not require prior knowledge of Taskmigo package structure, class names, or internal execution order.
    - Start with **reviewer context**: in 2–4 sentences, explain the affected behavior, why the relevant subsystem exists, and any term the failure story depends on. Introduce implementation names only after their responsibility is clear.
    - When useful, show one concrete input, policy, request, state transition, or configuration that reproduces the defect so the rest of the RCA has a shared example.
    - Explain the **failure mechanism in causal order**, from trigger to user-visible symptom. Prefer numbered steps when the defect crosses multiple components or phases. At every step, say both what the component was expected to guarantee and why the defect was allowed to continue.
    - Identify the **root cause** as the missing/incorrect contract, assumption, state transition, validation boundary, ownership rule, or interaction that made the failure possible. Do not merely rename the final exception or symptom.
    - Explain the **escape and detection gaps**: why existing tests, review assumptions, validation, static analysis, observability, or specification did not catch the defect. Do not use "human error" as a sufficient explanation.
    - Explain the **solution and prevention**: what invariant the fix establishes, why that invariant addresses the cause instead of one failing example, and what regression test or guardrail protects it.
    - Cite source evidence when it materially helps the reviewer verify a claim. Prefer direct links to the relevant production code and regression tests using immutable GitHub permalinks pinned to the **full fixed commit SHA**, for example `https://github.com/taskmigo/taskmigo/blob/<40-char-fixed-sha>/path/to/File.java#L10-L25`. Never use a moving branch such as `next` for RCA code evidence. If later edits change cited code, refresh the permalink to a fixed commit that contains the final cited implementation.
    - Historical/pre-fix links may be added when they are necessary to demonstrate the old behavior, but they supplement rather than replace fixed-commit evidence for the implemented correction.
    - Consider a small Mermaid diagram when the failure path crosses several components, layers, asynchronous steps, or state transitions and prose alone is harder to scan. Use responsibility-first labels, keep the graph focused on the causal path, and make the surrounding prose sufficient without the diagram. Do not add Mermaid for a simple one-step defect merely for decoration.
    - Base the analysis on direct evidence from the implementation, failing behavior, tests, logs, and issue or incident context. Do not infer the cause from commit messages or repeat the Summary/Changes sections as analysis.
    - If evidence is insufficient to establish part of the analysis, state what is unknown and what evidence is missing instead of speculating.
    - Revisit the Root Cause Analysis after every material repair that changes the diagnosis, the failure path, or cited code so the PR never carries a stale explanation or stale permalink.

11. **Preserve machine-actionable PR metadata across title/body rewrites.**
    - Before replacing or substantially rebuilding an existing PR body, read the current PR body and capture machine-actionable directives that are still semantically valid.
    - Treat metadata preservation separately from content generation: Summary, Changes, RCA, and other prose must still be rebuilt from the actual diff/evidence when required, but the old body remains authoritative for existing GitHub directives that would otherwise be lost.
    - At minimum, capture issue-closing directives using GitHub-supported closing keywords such as `close`, `closes`, `closed`, `fix`, `fixes`, `fixed`, `resolve`, `resolves`, and `resolved`, including every referenced issue.
    - Preserve the exact issue relationship unless the implementation no longer closes that issue, the maintainer explicitly asks to remove/change it, or the issue reference is proven stale.
    - When rebuilding the body from a PR template, reinsert valid closing directives in a stable visible location, preferably at the end of the Summary or as a standalone line immediately after it.
    - After every PR body update, re-read the PR and verify that every expected closing directive is still present. If a directive was accidentally dropped, repair the PR body immediately before doing further PR bookkeeping.
    - Do not treat a plain cross-reference, linked/connected issue relationship, or mention such as `#123` as equivalent to a closing directive. A PR merged into the repository default branch only auto-closes the issue when GitHub receives a valid closing keyword relationship (or the issue is closed separately).
    - For cross-repository issues, preserve the fully qualified `owner/repository#number` form when that was the original relationship.

12. **Use a change freeze before the final CI cycle.**
    - After the implementation is functionally complete, perform one bounded self-review and one complete direct-impact scan before the final implementation push.
    - Search for consumers of changed public contracts: enums, interfaces, DTOs, schemas, adapters, persistence binders, serializers, switch statements, generated artifacts, and tests.
    - Classify discoveries as blockers/required integration gaps versus adjacent improvements. Only the first category belongs in the current PR after the freeze.
    - Apply deterministic formatting before the push when possible.
    - Rewrite/finalize the PR body after the implementation has stabilized, not after every intermediate mutation.
    - Once the final CI cycle starts, do not expand scope because of a new internal code-quality idea. Change the head only for a concrete CI failure, a discovered blocker/required integration gap, a maintainer request, or material new external evidence.

## Pre-CI preflight

Before opening a PR or starting the final implementation CI cycle when no local build runner is available:

1. Search for references to removed, renamed, or extended classes, packages, methods, enums, interfaces, schema contracts, and persistence adapters.
2. For a changed public or cross-module contract, inspect every direct consumer category that can make the change incomplete: switch statements, serializers, persistence binders, translators/visitors, generated artifacts, API documentation, and tests.
3. Inspect compile-sensitive call sites changed by the refactor, especially method references, generic functional interfaces, Spring Data derived-query names, constructor injection, and moved package imports.
4. Confirm that new application/domain packages do not violate the repository architecture rules already visible in tests or `AGENTS.md`.
5. Run the bounded post-implementation self-review now. Resolve blockers and required integration gaps in one batch; defer adjacent improvements.
6. Apply the mandatory Generated Artifact Impact Check in the [delivery policy](../../.agents/skills/taskmigo-delivery/SKILL.md); generate applicable outputs before the final CI cycle when execution is available, or record the pending canonical CI generation explicitly before an evidence-collection push. Apply deterministic formatter output when available before the push rather than using CI as the formatter.
7. For multi-file connector edits, verify the final branch tree/ref points to the intended commit before creating or updating the PR.
8. Finalize or substantially rewrite the PR body only after the implementation and cited fixed SHA have stabilized.
9. Do not claim local validation when only static inspection was possible; CI remains the execution evidence.

This preflight does not replace CI. Its purpose is to eliminate obvious compile/reference mistakes before starting an expensive workflow cycle.

## CI triage procedure

### Step 1: Establish the current revision

Capture:

- PR number.
- Base branch.
- Current head branch.
- Current head SHA.

All following CI results must match that SHA.

If the PR changed while you were working, restart CI triage from the new SHA.

### Step 2: Fetch workflow-run summaries

Fetch workflow runs associated with the current head SHA. Keep only compact fields such as:

- Workflow/run id.
- Workflow name.
- Status.
- Conclusion.
- Head SHA.
- URL when useful.

Do not fetch full logs here.

Classify runs into:

- **Actionable:** completed with failure, timed out, or cancelled unexpectedly.
- **Done:** completed successfully or intentionally skipped.
- **Pending:** queued or in progress.

Investigate Actionable first.

### Step 3: Drill into each failed run

For each failed run:

1. Fetch its jobs.
2. Select only failed/timed-out/cancelled jobs.
3. Fetch step summaries for those jobs.
4. Locate the first meaningful failing step.
5. Fetch that job's log only if the step summary does not already identify the fix.
6. Extract a small error-focused window instead of retaining the entire log in context.

When several workflows fail, gather the root cause from all of them before changing code.

### Step 4: Use check-specific fast paths

#### Formatting

Follow the [formatting patch procedure](#formatting-patch-artifact) below. Use canonical exact-head evidence before any manual repair.

#### Markdown / YAML

- Read the reported file and line/rule first.
- Fix all reported files in the same pass.
- Avoid fetching unrelated workflow logs.

#### Server / Java

Follow the [Gradle log procedure](#gradle-log-artifact) for failed Gradle builds and the [OpenAPI snapshot procedure](#openapi-snapshot-artifact) for stale generated contracts.

Triage the failing step category before opening large logs:

- Compilation / type checking.
- Checkstyle.
- NullAway/null-safety.
- Unit/integration test.
- Architecture test.
- Build/package failure.

Fix the concrete compiler/static-analysis diagnostic first. Do not infer a broader failure until it is resolved.

#### Qodana

Follow the [Qodana results procedure](#qodana-results-artifact). Failed-run results JSON is the primary file-based evidence; do not expect a job-summary payload from the current workflow. Classify bootstrap, project import, classpath, cache and report-generation failures separately from source findings. Group findings by rule and shared cause before editing. Fix systemic tooling or dependency problems at the owning boundary rather than suppressing findings. Do not weaken profiles, thresholds, exclusions or suppressions to pass CI. Code scanning is secondary; a successful SARIF upload is not proof of zero findings. Do not infer exact source locations from aggregate counts.

If the user supplies an Actions run URL, inspect that run first and distinguish historical evidence from current-head evidence. An empty results array means no source findings were reported; missing results may indicate a tool/bootstrap failure. When the artifact is unavailable, use the exact-run job/step diagnostics and uploaded code-scanning SARIF as secondary evidence. If only aggregate inspection counts are accessible, inspect matching patterns in the current diff and fix only when inspection semantics and counts strongly support the diagnosis; otherwise report the missing locations. Do not add diagnostic uploads, enable upload-result, connect Qodana Cloud or rerun expensive tools merely to recover already-available evidence.

For nullability findings, inspect enclosing/package `@NullMarked`, `@Nullable`, method overrides and generic contracts, anonymous/test helpers, and package moves before changing behavior. Restore the intended contract rather than adding suppressions or unrelated defensive behavior. Address all supported new findings in the same batch.

#### Kubernetes / E2E

- Inspect job steps first to determine whether failure is setup, deploy, readiness, Helm/integration, browser test, or report upload.
- Prefer the generated test/report artifact when the test runner completed.
- Do not block earlier fixes on this typically slower workflow.

#### Performance

- Inspect the benchmark/test threshold result and the concrete regression first.
- Distinguish infrastructure/setup failure from an actual performance threshold failure.

## After a fix is pushed

Before pushing a CI-driven repair, assign the failure to its owning problem commit. Rewrite that commit and replay later problem commits when necessary; do not add a repair-only commit to final history unless CI infrastructure itself is the problem.

1. Re-read the PR and capture the **new head SHA**.
2. Forget old run ids as authoritative state.
3. Do not query old in-progress runs again just to see how they finish.
4. Fetch workflow runs for the new SHA once they exist.
5. Apply the same fail-fast triage.
6. If the new SHA has only pending runs and there is no useful non-polling work left, report the pending state and stop.
7. Do not use the pending interval to reopen design exploration that already passed the change freeze. Useful work is limited to evidence/documentation already required by the current change, not discovering optional new scope.

A new commit invalidates every previous current-state conclusion. Old completed diagnostics are historical evidence only.

## Local workspace and network failures

A local clone/build is useful only when the environment supports it.

If a local Git operation fails because the runtime cannot resolve or reach GitHub:

- Do not repeatedly retry clone/fetch with the same network path.
- Continue repository reads/writes through the available GitHub connector/API.
- Use remote CI as execution evidence when local execution is unavailable.
- Be explicit about which verification was remote vs local.

Do not turn an environment networking problem into a repository debugging task.

## GitHub mutation hygiene

- Prefer a separate focused branch for unrelated process/tooling changes rather than appending them to a feature PR.
- Do not send fork-only PR fields for a same-repository PR. In particular, omit `maintainer_can_modify` unless the operation is actually cross-repository and the API requires it.
- Do not run concurrent writes against the same file path.
- Before updating an existing file, fetch its current blob SHA.
- After a write, use the returned commit/blob SHA for any immediately subsequent sequential update.
- For many-file changes, prefer tree-level writes with inline content over per-file blob creation loops.
- When a connector/API operation fails because the orchestration itself is too large, reduce the batch size or switch primitives; do not replay the same oversized orchestration.

## Pull request finalization

Do not finalize the PR description from stale evidence.

Before marking pipeline verification complete, use either a final current-head CI snapshot or an explicit maintainer confirmation that all required checks passed for the current PR.

When using CI as the evidence:

1. Confirm the PR head SHA.
2. Confirm every required check for that SHA is complete and successful.
3. Confirm there are no hidden failed jobs inside a superficially successful workflow.
4. Re-check mergeability if that matters to the task.
5. Update the PR verification/checklist only after this final snapshot.

When the maintainer explicitly confirms all required checks passed:

- Treat that update as current-state evidence for the PR unless the head changes afterward.
- Do not poll again solely to reproduce the same green status.
- Update only the verification facts the maintainer actually confirmed.

When using the repository PR template:

- Build Summary/Changes from the actual code/diff, not commit messages.
- Before replacing an existing PR body, capture valid machine-actionable directives such as `Closes #123`; after the update, re-read the PR and verify those directives were preserved.
- Use pinned specification tags when applicable.
- Record concrete verification evidence.
- Do not mark "all required pipeline checks pass" while any required check is still pending.

## Context and payload discipline

Large GitHub payloads can slow the agent and truncate useful context.

Avoid:

- Full PR diff fetches for status-only questions.
- Full issue/PR comment history when one known bot summary is sufficient.
- Logs for successful jobs.
- Logs for every job in a failed run.
- Printing raw workflow-run/job objects into the conversation.

Prefer compact projections. Conceptually:

```text
runs: id, name, status, conclusion, head_sha
jobs: id, name, status, conclusion
steps: name, status, conclusion
log: only an error-focused excerpt when needed
```

If a response is truncated, immediately switch to smaller targeted calls rather than asking for the same oversized payload again.

## Anti-patterns

Do **not**:

- Poll the entire PR repeatedly while CI is running.
- Poll an old SHA after a new commit has been pushed.
- Issue consecutive status-only requests with no new signal between them.
- Exceed the per-turn repair budget trying to force a green pipeline in one response.
- Create dozens of blobs/tool calls in one orchestration block when one or a few tree writes can represent the same change.
- Wait for the slowest job before inspecting an already-failed fast job.
- Keep checking workflow runs from an old SHA after a push.
- Fix only the first failure when several completed jobs already expose independent failures.
- Re-run CI before determining whether the failure is deterministic code/configuration.
- Re-run all jobs when only one flaky job needs a retry and a targeted retry is supported.
- Fetch full logs before checking job/step summaries.
- Modify a Qodana workflow, threshold, profile, suppressions, or artifact settings solely to extract diagnostics from a failing Qodana run.
- Treat a successful GitHub Code Scanning upload/check as proof that the Qodana Action had no findings.
- Claim exact Qodana file/line locations when only aggregate inspection/count evidence is available.
- Retry a known-broken local Git/network operation several times.
- Update the PR checklist to green before final-head verification or explicit maintainer confirmation.
- Continue polling after the maintainer has explicitly confirmed all required checks passed, unless a documented exception requires fresh CI data.
- Ignore a maintainer interruption and finish an already-started polling loop before processing the new status.
- Assume an API mutation option is valid for both same-repository and fork PRs.
- Rebuild an existing PR body from the template without preserving and verifying still-valid issue-closing directives.
- Run a full adversarial self-review after every repository mutation or CI status change.
- Push a new SHA for each internally discovered cleanup or code-quality idea.
- Squash distinct problem commits together. Clean temporary/mechanical history only within each owning problem, preserving one final reviewable commit per independently reviewable problem.
- Leave a known-broken problem commit in final history and append a later `fix pipeline`/format/checkstyle/CI-repair commit. Rewrite the owning problem commit instead, replaying later problem commits if necessary.
- Rewrite immutable RCA permalinks after every intermediate commit instead of waiting for a stable fixed SHA.
- Use PR-triggered CI as an interactive implementation loop when one preflight can expose the same direct consumers or integration gaps.

## Decision loop

Use this loop until the current interaction has no further actionable work:

```text
scope frozen + coherent implementation pushed
    -> current PR head SHA
    -> maintainer explicitly confirms all required checks passed?
        yes -> stop polling -> finalize supported PR/tracking bookkeeping -> report state
        no  -> compact workflow-run snapshot
            -> any completed failures?
                yes -> failed jobs -> failed steps -> minimal logs -> collect all causes
                     -> fix as one batch -> targeted validation -> push
                     -> re-anchor to new SHA
                no  -> any useful work while checks run?
                        yes -> do it, then take one fresh snapshot if state may have changed
                        no  -> report exact pending state; do not busy-wait
            -> all required checks successful on current SHA
                -> final PR verification + mergeability check
```

Optimize for **time to first actionable diagnosis**, not time spent observing the pipeline.

## Formatting patch artifact

Use the Formatting workflow's generated patch artifact as the canonical repair source for Prettier failures.

### Formatting required repair order

1. Anchor the repair to the current PR head SHA.
2. Identify the failed `Formatting` workflow run for that exact SHA.
3. List artifacts for that run and locate `formatting-patch`.
4. Download the artifact and extract `formatting.patch`.
5. **Apply the whole patch instead of manually fixing files.**
   - With a local workspace, run `git apply --check formatting.patch` and then `git apply formatting.patch`.
   - With connector-only repository access, treat the artifact patch as the exact change set and apply it in one focused tree-level mutation rather than reconstructing formatter output file by file.
6. Verify the resulting diff contains only the formatter changes represented by the artifact, then push the owning problem commit and use the next `Formatting` run as verification.
7. Use the `Formatting patch for AI agents` log section only when the artifact is missing, failed to upload, or cannot be read.

This artifact-first ordering is mandatory.

### Formatting run identity rules

- The patch artifact must come from the failed Formatting run for the current PR head SHA.
- If the PR head changes, discard the old artifact and fetch the artifact produced for the new head.
- If `git apply --check` fails, first verify that the patch and workspace belong to the same head SHA. Do not resolve patch rejects by manually approximating Prettier output.

### Formatting anti-patterns

Do not manually reformat one file at a time while a current-head `formatting-patch` artifact exists. Do not infer Prettier layout from style preferences. Do not install or rerun formatting tooling solely to recreate output already captured in the artifact. Do not use a patch artifact from an older SHA as current-state repair input.

## Gradle log artifact

Use the generated Gradle log artifact as the primary diagnostic source for Taskmigo Server workflow failures.

### Gradle required evidence order

1. Anchor the investigation to the current PR head SHA.
2. Identify the failed `Server` workflow run, its run id, run attempt, failed job, and failed step.
3. If the failure is the Gradle build, list artifacts for that exact run and locate `server-build-log-<run_id>-<run_attempt>`.
4. Download the artifact and read `server-build.log` as a file. Search the file for targeted markers such as `FAILURE:`, `What went wrong`, `Execution failed for task`, `FAILED`, `error:`, `Caused by:`, `There were failing tests`, and `Checkstyle rule violations`.
5. Retain only the small error-focused windows needed for diagnosis. Do not load the whole file into agent context when targeted search is sufficient.
6. Fetch the raw GitHub Actions job log only when the artifact is missing, failed to upload, or the failure occurred before the Gradle log file was produced.

This ordering is mandatory for Taskmigo Server/Gradle failures.

### Gradle run identity rules

- The artifact must belong to the same workflow run and run attempt being diagnosed.
- Confirm that run belongs to the current PR head SHA before treating its contents as current-state evidence.
- Never substitute an artifact from another run merely because the job name is the same.
- Artifacts from older SHAs are historical evidence only after the PR head changes.

### Gradle anti-patterns

Do not repeatedly request a large raw Gradle job log after it is truncated or retrieval fails. Do not infer a Gradle failure from the PR diff when the artifact is available. Do not use the short console tail or `Agent failure summary` as a replacement for `server-build.log` when the artifact can be downloaded.

## OpenAPI snapshot artifact

Use the generated OpenAPI artifact as the canonical repair source when the Server workflow reports a stale OpenAPI snapshot.

### OpenAPI required repair order

1. Anchor the repair to the current PR head SHA.
2. Identify the failed `Server` workflow run for that exact SHA, including run id and run attempt, and confirm `Verify OpenAPI snapshot` failed because the generated snapshot differs.
3. List artifacts for that exact run and locate `generated-openapi-<run_id>-<run_attempt>`.
4. Download the artifact and extract `openapi.yaml`.
5. Replace `server/apps/web/src/main/resources/static/api/docs/openapi.yaml` with the artifact file exactly.
   - With a local workspace, copy the extracted file over the checked-in snapshot.
   - With connector-only access, use the extracted artifact content as one complete file replacement.
6. Verify the replacement did not introduce unrelated edits, then update the owning problem commit and use the next `Server` run as verification.
7. Use the job-log diff or regenerate locally only when the current-head artifact is missing, failed to upload, or cannot be read.

### OpenAPI run identity rules

- The artifact must come from the failed Server run and run attempt for the current PR head SHA.
- If the PR head changes, discard artifacts from older SHAs.
- If OpenAPI generation itself fails before a snapshot mismatch is established, diagnose that failure from the current job log instead of treating an older or unchanged snapshot as canonical.

### OpenAPI anti-patterns

Do not reconstruct a large generated OpenAPI file from console diff output while a current-head artifact exists. Do not hand-edit generated sections. Do not use an artifact from another run, attempt, or SHA merely because its filename looks similar.

## Qodana results artifact

Use the generated Qodana results artifact as the primary file-based diagnostic source for failed Taskmigo Qodana runs.

### Qodana required evidence order

1. Anchor the investigation to the current PR head SHA.
2. Identify the failed Qodana workflow run for that SHA and record its run id and run attempt.
3. List artifacts for that exact failed run and locate `qodana-results-<run_id>-<run_attempt>`.
4. Download the artifact and read `qodana-results.json` as a file. It contains only the Qodana result objects needed for source-finding triage, without the rest of the SARIF document.
5. Search or query only the fields needed for diagnosis, especially `ruleId`, `message`, `level`, and `locations`. Group actionable findings by rule and source file before changing code.
6. Keep only small finding-focused windows in agent context rather than loading the complete results file when targeted search is sufficient.
7. Fetch the raw `Analyze` job log only when the results artifact is missing, the artifact failed to upload, Qodana failed before producing SARIF/results, or execution/import/configuration diagnostics are required.

Successful Qodana runs intentionally produce neither a diagnostic artifact nor a Qodana job-summary payload. Absence of `qodana-results-<run_id>-<run_attempt>` on a successful run is expected.

This ordering is mandatory when the exact-run results artifact is available.

### Qodana run identity rules

- The artifact must belong to the same failed Qodana workflow run and run attempt being diagnosed.
- Confirm that run belongs to the current PR head SHA before treating its contents as current-state evidence.
- Never substitute a results artifact from another run merely because the workflow or job name is the same.
- Artifacts from older SHAs are historical evidence only after the PR head changes.

### Qodana interpretation rules

- `qodana-results.json` intentionally contains only `.runs[].results[]` from Qodana SARIF. Tool metadata, rule catalogs, invocation metadata, and other SARIF sections are not duplicated into the artifact.
- GitHub Code Scanning remains a secondary signal because upload/mapping behavior can differ from Qodana's own finding set.
- Distinguish source findings from Qodana bootstrap, project import, classpath, cache, or execution failures. When Qodana never produced results, diagnose those failures from step metadata or the raw job log instead of inventing source locations.
- Do not weaken Qodana profiles, thresholds, excludes, or suppressions merely to make CI green.

### Qodana cache and performance

Native analysis must remain a full project scan with the configured inspection profile and zero-findings threshold. Explicit native CLI arguments prevent an unused Docker image pull. Restore the Server workflow's Gradle cache read-only before generating grammar sources; do not skip generation on a cache hit. The Qodana analysis cache uses a shared namespace scoped to the action version, runner OS/architecture, toolchain and build/inspection configuration. Compute the configuration fingerprint immediately after checkout using Git index entries for tracked toolchain, Gradle wrapper, Gradle scripts, dependency configuration, build logic and Qodana configuration. Do not hash generated workspace files or application source into this compatibility fingerprint; the exact checked-out revision remains a separate primary-key suffix. A namespace change invalidates existing analysis caches. Only the default branch saves analysis caches; pull requests can restore compatible state, but a miss must still run the full scan. The repository's existing cache cleanup policy remains in effect.

When benchmarking changes, compare the same source revision with cold and warm analysis state and record total job time, cache transfer, parser generation, scan time and SARIF success. A cache hit is not evidence of correct findings or a successful inspection. On cache-specific failure, distinguish import/bootstrap errors from source findings and compare against a cold run without weakening the inspection profile.

Measured reference (December 2026, PR #403): original native job 312 s; shared Gradle cache 213 s; temporary PR-scoped native analysis cache 148 s on a same-revision warm rerun and 181 s on a workflow-only revision. These warm runs used experimental cache keys, not a verified default-branch restore. The final tracked-input namespace was stable across workflow-only revisions; cold native samples were 227 s and 178 s. On the profiled native cold run, analysis averaged 96.2% CPU utilization across four vCPUs, with no swap and no analysis-stage I/O wait; engine-specific GC was not established. Do not tune heap or increase concurrency solely from these samples. The Docker comparison used the same linter build and reported zero findings but took 345 s versus 178 s for native, with 917 versus 58 Gradle download log entries; retain native mode. See [warm benchmark](https://github.com/taskmigo/taskmigo/actions/runs/48262039470/attempts/2), [native profiling](https://github.com/taskmigo/taskmigo/actions/runs/48272658789), and [Docker benchmark](https://github.com/taskmigo/taskmigo/actions/runs/48274236867). These are observed runner timings, not guaranteed production latency. After integration, verify the first default-branch cache save and a compatible PR restore; a cold scan is expected until the namespace is populated.

### Qodana anti-patterns

Do not repeatedly request the large raw Qodana job log when `qodana-results.json` is available as an artifact. Do not download the full SARIF merely to recover findings already present in the results artifact. Do not infer file/line locations from the PR diff when the result objects contain them. Do not treat a missing results artifact on a successful run as a failure.

## Kubernetes integration cache and performance

Keep the local Docker Bake group independent from GitHub Actions. Integration CI uses the four loaded product images and cache-only exports for reusable server compilation, server runtime and client source stages. Preserve the exact packaged revision, image version and revision labels, image size limits, Helm tests, browser E2E and failure diagnostics. Cache availability must never bypass those checks. BuildKit cache exports remain best effort; an unavailable cache must not prevent a correct build. Use only the stable v2 cache scopes.

Start Minikube, image building and E2E preparation together; prepare PostgreSQL and Gateway services after cluster startup, then deploy the prepared images after all preparation succeeds. Keep the default BuildKit solver parallelism and the two-CPU, 6000 MB Minikube allocation. Use the pinned root mise toolchain and frozen pnpm installations. Keep system dependencies and Playwright browser installation mandatory. The Minikube asset cache includes both Minikube and Kubernetes versions.

Observed CI evidence from December 2026 ([PR #405](https://github.com/taskmigo/taskmigo/pull/405)):

- The [historical baseline](https://github.com/taskmigo/taskmigo/actions/runs/48049954028) took 301 s. The [best pre-pnpm observation](https://github.com/taskmigo/taskmigo/actions/runs/48321638908) took 196 s (34.9% shorter).
- The [full pnpm migration run](https://github.com/taskmigo/taskmigo/actions/runs/48326671678) passed at 218 s for integration, with 3.3 s E2E package installation, 62.9 s E2E preparation and 104.5 s Docker building. Version tests passed 36/36.
- Browser binary caching was rejected: [cold](https://github.com/taskmigo/taskmigo/actions/runs/48328405971/attempts/1) took 236 s and [warm](https://github.com/taskmigo/taskmigo/actions/runs/48328405971/attempts/2) took 223 s. The 293 MiB warm cache reduced E2E preparation to 54.7 s but did not improve total job time against the 218 s reference.
- The [two-operation BuildKit trial](https://github.com/taskmigo/taskmigo/actions/runs/48331243914) took 239 s for integration; the separate Server job encountered Maven Central HTTP 429. A fixed solver limit did not demonstrate a total-duration improvement.
- The [Minikube 1.39.0 and Kubernetes 1.37.4 upgrade](https://github.com/taskmigo/taskmigo/actions/runs/48333130126) passed all CI, including 11 browser E2E tests, with a cold integration duration of 286 s. Docker building took 81.2 s, while E2E setup took 181 s, including 115 s downloading 33.6 MB from an Ubuntu APT mirror. The new cluster cache was saved successfully.

These observations are not controlled repeated benchmarks and do not establish a guaranteed speedup for the final configuration. Do not use a best historical sample as the final runtime. Keep the migration and cluster upgrade for reproducibility and verified compatibility. Remove the exploratory browser cache, solver limit and temporary resource sampler; retain the benchmark evidence in the linked historical runs. Do not delete remote caches manually. Additional optimization is outside this PR's final scope.
