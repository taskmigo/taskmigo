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
Write for a reviewer who knows the product but has never seen this code. If they cannot explain the bug back to you after one read, rewrite it.
Rules: plain words, short sentences, one idea per paragraph. Define a term the first time. Name a class or file only after saying what it is responsible for. No unexplained jargon, acronyms or internal nicknames. State what you verified and what is only inferred; never present a guess as fact.
Use exactly these five numbered parts, in this order:
1. **Context** (2-4 sentences): what the feature should do, why this boundary exists, and one concrete failing example (input, action, expected result, actual result).
2. **Root cause**: the single wrong or missing assumption, contract or invariant, in one or two sentences. Not the symptom, not the fix.
3. **Failure mechanism**: the chain from trigger to symptom in causal order, naming what each step should have guaranteed. Add a small Mermaid sequence or flow diagram when more than one component or an async step is involved; the prose must still stand alone.
4. **Why it escaped**: the missing test, check, review assumption, logging or specification. "Human error" is not enough.
5. **Solution and prevention**: the invariant now guaranteed, why that removes the cause rather than hiding the symptom, and which test guards it. Link the bug issue.
Cite code with permalinks pinned to the full fixed commit SHA (never `next`, `main` or the PR branch); refresh them when cited code changes. Pre-fix links may supplement.
Evidence comes from code, failures, tests, logs and issues. State unknowns explicitly. Do not infer causes from commit messages or repeat Summary and Changes.
-->

## Verification

<!--
Fully covered by CI with no required non-CI evidence: write exactly `Covered by automated CI.` and nothing else; no job names or statuses.
Otherwise: only evidence CI cannot provide (independent review, authorization analysis, manual scenarios, operational checks, screenshots, logs), and why if not obvious.
Not applicable: `N/A`. No vague "OK"/"Done", invented results or diff statistics.
For authorization-sensitive changes, include Authorization Analysis and independent Software Architect evidence per docs/engineering/standards/authorization-analysis.md. A CI pass does not replace this evidence; report missing evidence and the reviewed revisions. For other implementation changes, record the independent Software Architect result required by CONTRIBUTING.md. For security-sensitive changes, record independent Security Reviewer verdict, base/head, evidence, findings and unchecked areas; missing required evidence or review is INCOMPLETE.
Say whether each review ran in a new or a resumed context, and why a verdict still holds for a later head (docs/engineering/standards/review-workflow.md).
-->

## Quality Control

<!--
The result of the independent Quality Control (docs/engineering/standards/independent-quality-control.md): PASS or what stays open, what Quality Control found and how it was solved, and the test cases it added.
Report what Quality Control returned, including findings you disagree with. `N/A` with a reason when users cannot notice the change.
-->

## Design

<!--
For material user experience changes, report the independent Designer verdict, exact base/head, evidence, findings and unchecked areas. State INCOMPLETE when review or required evidence is unavailable. Otherwise write N/A with the impact-based reason. Human visual baseline approval remains separate.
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
- [ ] For bug fixes, the RCA follows the five numbered parts, a reviewer unfamiliar with the code can explain the bug back after one read, and it uses fixed-commit code evidence and Mermaid visualization where they materially improve clarity.
- [ ] Tests and documentation are updated where applicable.
- [ ] Exactly one new Changie fragment summarizes the ordinary PR's changes and impact, or the Release PR contains generated cumulative release notes; inherited fragments remain unchanged.
- [ ] Each non-merge commit owns one independently reviewable problem, includes its related verification/artifacts, and has a specific, accurate Conventional Commit message. Temporary repairs are folded into the owning commit.
- [ ] The change follows the contribution guidelines.
- [ ] All required pipeline checks pass.
