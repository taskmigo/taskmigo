<!-- markdownlint-disable MD041 -->

## Summary

<!--

Briefly explain the core problem and high-level strategy (1–3 sentences).
- Mandatory (AI): You MUST analyze and read the raw code diff/changes directly to infer the underlying problem and strategy.
- Focus on WHAT problem is solved and WHY this approach was taken.
- FORBIDDEN (AI): Do NOT rely on, paraphrase, or summarize commit messages, existing PR titles, or existing PR descriptions.
- FORBIDDEN (AI): Do NOT write meta-commentary (e.g., "This PR introduces changes to..."). Get straight to the point.

-->

## Specification

<!--

Link the relevant Product Specification documents in this repository at the reviewed commit or PR revision, and identify affected stable requirement IDs.
- A behavior or UI change must include its approved requirement changes and verification in the same PR when applicable.
- Use immutable revision links or PR file references for review; moving branch links alone are not historical evidence.
- Technical implementation contracts belong to their engineering owners, not the Product Specification. No independent specification tag or release is required.
- Write `N/A` only when the change is not implementing or modifying product behavior, and explain why.

-->

## Changes

<!--

List meaningful architectural, functional, or structural modifications based strictly on code analysis.
- Mandatory (AI): Inspect the visual diffs, modified functions, and AST/file structures directly instead of relying on commit messages or metadata.
- Start every bullet point with a capital letter.
- Structural organization:
  - If changes span multiple domains or are extensive, group related items using nested bullets or bold topic headings to improve readability.
  - If changes are few or straightforward, a simple flat list is preferred.
- FORBIDDEN (AI): Do NOT rely on commit log messages to construct this list.
- FORBIDDEN (AI): Do NOT output long, unorganized flat lists when items can be logically grouped by feature, layer, or component.
- FORBIDDEN (AI): Do NOT include Git lifecycle operations (e.g., "Rebase onto branch", "Merge main", "Resolve merge conflicts").
- FORBIDDEN (AI): Do NOT list automated formatting noise (e.g., "Fix trailing whitespace", "Add missing semicolon", "Update lockfile").
- FORBIDDEN (AI): Do NOT list temporary developer actions (e.g., "Add console.log for debugging", "Temporarily disable test").
- FORBIDDEN (AI): Do NOT list file renames, imports reordering, or mechanical code formatting as core changes.

-->

## Root Cause Analysis

<!--

Required for every pull request that fixes a bug, defect, or regression. For changes that do not fix a defect, write `N/A — this pull request does not fix a defect.`

Write this section for a reviewer who understands the product/domain but may not know Taskmigo's internal packages, classes, or execution flow. The RCA should be understandable without opening the source first.

Recommended structure for bug fixes:

1. **Reviewer context**
   - In 2–4 sentences, explain the affected behavior and why the relevant subsystem/boundary exists.
   - Define internal terms before using class/type names as shorthand.
   - When useful, include one concrete failing input, request, policy, state, or configuration that the rest of the RCA can follow.

2. **Root cause**
   - Identify the precise technical/design condition that made the defect possible.
   - Prefer the missing or incorrect invariant/contract/assumption over the final exception.
   - Do not merely restate the observed symptom.

3. **Failure mechanism**
   - Walk from trigger to user-visible failure in causal order.
   - Prefer numbered steps when multiple components/layers are involved.
   - Explain what each boundary was expected to guarantee and why the bad state was able to cross it.

4. **Escape and detection gaps**
   - Explain why the defect was introduced or remained unnoticed.
   - Identify the concrete gap in tests, review assumptions, validation, static analysis, observability, specification, or other safeguards.
   - `Human error` alone is not a sufficient explanation.

5. **Solution and prevention**
   - State the invariant established by the fix.
   - Explain why it addresses the root cause rather than one specific failing input.
   - Name the regression test(s) or guardrail(s) that prevent recurrence.
   - Link relevant historical incidents, including failures with the same mechanism but different symptoms. Identify the actual trigger scenario, the negative case and its verification evidence; if automation is infeasible, identify the manual check or explicit maintainer-approved deferral.

### Evidence and visualization

- Cite relevant production code and regression tests when they materially help verify the RCA.
- Code citations MUST use immutable GitHub permalinks pinned to the **full fixed commit SHA**, e.g. `https://github.com/taskmigo/taskmigo/blob/<40-char-fixed-sha>/path/to/File.java#L10-L25`.
- Do NOT use moving branch links such as `next`, `main`, or the PR branch for RCA code evidence.
- Historical/pre-fix links may be included when needed to prove the old behavior, but fixed-commit citations should anchor the implemented correction.
- If a later push changes cited code, refresh the citation to a fixed commit containing the final implementation.
- Consider a small Mermaid diagram when the failure crosses several components/layers, asynchronous steps, or state transitions and a diagram makes the causal path easier to scan.
  - Label nodes by responsibility first; add class/type names only when useful.
  - Keep the diagram focused on the failure path and corrected boundary.
  - Mermaid supplements the written RCA; the prose must still stand on its own.
  - Do not add a diagram to a simple one-step defect just for decoration.

Mandatory (AI):
- Build the analysis from the actual code/diff, failing behavior, tests, logs, and issue or incident evidence.
- Keep the analysis current when later fixes change the diagnosis, execution path, or cited code.
- State unknowns and missing evidence explicitly instead of speculating.
- Do not copy commit messages or repeat the `Summary` / `Changes` sections as a substitute for analysis.

-->

## Verification

<!--

Provide concrete validation evidence.
- IF FULLY COVERED BY AUTOMATED CI: Write exactly `Covered by automated CI.` and nothing else in this section.
  - Do NOT mention whether CI is pending, running, passed, failed, or waiting.
  - Do NOT list individual CI jobs, checks, workflows, or their statuses.
- IF NOT FULLY COVERED BY AUTOMATED CI: Describe only the validation that CI cannot cover, including the exact manual scenarios, operational checks, edge cases, screenshots, or logs needed to verify the remaining behavior.
  - Explain briefly why those checks cannot be automated when that is not obvious.
  - Do NOT restate checks already covered by CI.
- IF NOT APPLICABLE: Use `N/A`.
- FORBIDDEN (AI): Do NOT output single-word vague status like "None", "Nil", "OK", or "Done".
- FORBIDDEN (AI): Do NOT invent or hallucinate test results/metrics that were not explicitly provided in the diff or logs.
- FORBIDDEN (AI): Do NOT list Git metadata or diff statistics (e.g., "Tested 4 files changed with +120/-40 lines").

-->

## Breaking Changes & Risk Assessment

<!--

Explicitly highlight any potential side effects or breaking contracts.
- List DB schema migrations, API contract changes, security impact, or performance risks.
- Write "None" if there are no breaking changes.
- FORBIDDEN (AI): Do NOT guess or assume DB/API stability if new parameters/migrations are present.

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
