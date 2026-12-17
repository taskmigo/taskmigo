<!-- markdownlint-disable MD041 -->

## Summary

<!--
The core problem and strategy in 1-3 sentences: what is solved and why this way.
Derive it from the diff, never from commit messages or existing PR text. No meta-commentary.
-->

## Specification

<!--
Link affected Product Specification documents at the reviewed commit or PR revision (not moving branch links) with requirement IDs.
Behavior or UI changes include approved requirement changes and verification in this PR. Technical contracts stay with engineering owners; no specification tag or release is required.
Write `N/A` with a reason only if no product behavior changes.
-->

## Changes

<!--
Meaningful architectural, functional or structural changes, from the diff only. Capitalized bullets; group when extensive.
Exclude Git operations, formatting noise, lockfile updates, temporary debugging, renames, import order.
-->

## Root Cause Analysis

<!--
Required for bug, defect or regression fixes; otherwise `N/A — this pull request does not fix a defect.`
Readable by someone who knows the domain but not the code (name classes only after their responsibility):
1. Reviewer context (2-4 sentences): behavior, why the boundary exists, terms; a concrete failing input when useful.
2. Root cause: the missing or wrong contract, invariant or assumption, not the symptom.
3. Failure mechanism: trigger to symptom in causal order; what each boundary should have guaranteed.
4. Escape and detection gaps: the missing test, check, review assumption, observability or spec. "Human error" is not enough.
5. Solution and prevention: invariant established, why it addresses the cause, guarding tests, related incidents with trigger and negative case, or manual check or maintainer-approved deferral.
Cite code with permalinks pinned to the full fixed commit SHA (never `next`, `main` or the PR branch); refresh if cited code changes. Pre-fix links may supplement.
Add a small Mermaid diagram, with responsibility-first labels, only when a multi-component or async failure is hard to follow; prose must stand alone.
Use evidence from code, failures, tests, logs and issues; state unknowns; keep it current. Do not infer causes from commit messages or restate Summary and Changes.
-->

## Verification

<!--
Fully covered by CI: write exactly `Covered by automated CI.` and nothing else; no job names or statuses.
Otherwise: only what CI cannot cover (manual scenarios, operational checks, screenshots, logs), and why if not obvious.
Not applicable: `N/A`. No vague "OK"/"Done", invented results or diff statistics.
-->

## Breaking Changes & Risk Assessment

<!--
Schema migrations, API contract, security and performance risks, or "None". Do not assume DB/API stability when new parameters or migrations exist.
-->

## Checklist

- [ ] The PR title follows the sentence format:
  - [ ] Starts with a capital letter (e.g., `"Add OAuth2 login flow for core authentication"`)
  - [ ] Summarizes only the main changes (omits minor fixes or side tasks)
- [ ] The PR title and description reflect the current changes and follow the PR template whenever this pull request is created or updated.
- [ ] The pull request is focused and contains no unrelated changes.
- [ ] Applicable in-repository product requirements and IDs are linked at the reviewed revision, and approved changes are included with implementation and tests, or `N/A` is justified.
- [ ] For bug fixes, the RCA is understandable without prior internal knowledge and uses fixed-commit code evidence and Mermaid visualization where they materially improve clarity.
- [ ] Tests and documentation are updated where applicable.
- [ ] Exactly one new Changie fragment summarizes the ordinary PR's changes and impact, or the Release PR contains generated cumulative release notes; inherited fragments remain unchanged.
- [ ] Generated Artifact Impact Check is complete: affected outputs are synchronized and verified with canonical evidence, or non-applicability is justified. Record pending generation in the linked issue/intent; do not check this box while generation or verification is pending.
- [ ] Engineering knowledge impact is reviewed; relevant guides are linked in Changes, or a concise no-change reason is recorded.
- [ ] Applicable historical incidents and regression scenarios are reviewed; owner tests/CI or concrete manual evidence verify them, or an explicit scoped maintainer-approved deferral is linked. Record a concise reason when no relevant incident applies.
- [ ] Each non-merge commit owns one independently reviewable problem, includes its related verification/artifacts, and has a specific, accurate Conventional Commit message. Temporary repairs are folded into the owning commit.
- [ ] The change follows the contribution guidelines.
- [ ] All required pipeline checks pass.
