---
type: Engineering Standard
title: "Review standards"
description: "Construction and verification review standards."
tags:
  - review
  - delivery
---

# Review standards

Apply these repository-specific review requirements inside the native AI-DLC review stages, or directly in connector-only Chat. Use a bounded challenge to cover requirements not established by existing native review evidence; do not repeat a completed equivalent native review.

The goal is not to produce more argument. The goal is to find the strongest solution supported by the available evidence and the actual constraints.

## When to use

Apply these standards for:

- Every code review and pull-request review.
- Every meaningful self-review before declaring implementation work complete.
- Architecture, API, data-model, testing, tooling, or implementation choices with real trade-offs.
- Bug fixes where more than one root cause or repair strategy is plausible.
- Refactors where the proposed structure may only look cleaner while weakening behavior, compatibility, or operability.
- Any request to find the "best", "safest", "cleanest", "simplest", or otherwise preferred solution when several credible options exist.

Do not force a debate around trivial mechanical work that has no meaningful alternative or material risk.

## Native AI-DLC integration

When a running native AI-DLC directive schedules a reviewer, use the upstream reviewer protocol for its independent artifact or unit review. Do not dispatch a second reviewer for the same scope or recreate the engine's review records. Reuse the review's concrete findings and validation evidence where relevant to these standards. The bounded pre-implementation challenge, semantic-boundary proof, scope freeze, direct-consumer scan and post-implementation self-review remain Taskmigo obligations; cover gaps rather than repeating checks already established by current evidence. An upstream READY verdict does not waive a repository blocker. In Chat or when native review is not scheduled, apply these standards directly without simulating engine-owned review records.

## Core principles

1. **Do not defend the first answer.** Treat the initial proposal as a hypothesis to falsify.
2. **Separate proposal from critique.** The challenge pass should re-read the requirements and evidence instead of merely reacting to the proposal's rationale.
3. **Prefer evidence over intuition.** Source code, specifications, tests, logs, contracts, benchmarks, and repository conventions outrank stylistic preference.
4. **Distinguish fact from inference.** Mark assumptions and unresolved uncertainty internally; do not promote them to findings without support.
5. **Steelman alternatives.** Compare against the strongest credible alternative, not an intentionally weak one.
6. **Search for false positives too.** Try to disprove review findings before reporting them.
7. **Optimize for the actual objective.** "Best" means best under the stated constraints, not universally best.
8. **Minimize implementation surface, not readability.** After correctness is established, challenge whether the same behavior can be delivered with less new code, fewer branches, fewer abstractions, fewer changed files, or more reuse of existing primitives. Never trade away clarity, tests, validation, or required behavior merely to reduce line count.
9. **Keep the loop bounded.** More debate is not automatically better.
10. **Prove the runtime boundary before editing.** A framework capability or similarly named concept is not proof that the application boundary accepts it. Verify the exact artifact, owner, transport, scope, and consumer before mutating code.
11. **Freeze scope after synthesis.** Once the selected direction satisfies the stated acceptance criteria and hard constraints, treat adjacent discoveries as out of scope unless they block correctness, safety, compatibility, or the completeness of the selected fix.
12. **Review at checkpoints, not continuously.** Do not restart a full adversarial review after every edit, formatter change, test refactor, PR-body update, or CI status change. Review once before implementation and once after the coherent implementation is complete.
13. **Prefer seamless repairs over patches.** Functional correctness is necessary but not sufficient. A good fix should fit the surrounding architecture, naming, abstractions, dependency direction, and local idioms so naturally that the repaired code looks intentionally designed rather than visibly patched. If the smallest local change would leave duplicated branches, awkward exceptions, special-case plumbing, misplaced ownership, or a one-off abstraction that makes the codebase visibly uglier, reconsider the repair boundary before accepting it.

## Review responsibilities (Chat or uncovered native checks)

Use three internal passes. They are reasoning responsibilities, not personas to role-play in the final response.

### Proposer

Build the strongest initial solution or review assessment from the available evidence.

### Challenger

Assume the proposal may be wrong. Try to break it with counterexamples, conflicting requirements, hidden costs, regression paths, and stronger alternatives.

### Synthesizer

Resolve the disagreement using evidence and constraints. Keep, modify, or reject the initial proposal and define the verification needed for the selected direction.

## Workflow

See [Workflow](design-workflow.md).

## Scope triage and freeze point

The most common self-review failure mode is turning discovery into scope expansion. Prevent it explicitly.

After synthesis:

1. **Freeze the problem statement.** The current task is defined by the user's request, issue acceptance criteria, specification, and regressions introduced by the chosen fix.
2. **Scan the complete execution surface once.** Before the first implementation push, inspect direct consumers, adapters, serializers, switch statements, persistence binders, generated artifacts, and tests that must understand the changed contract. This is where required integration gaps should be found.
3. **Batch required changes before CI.** Prefer one coherent implementation and one preflight over a sequence of speculative pushes.
4. **Triage later discoveries.** Fix only blockers and required integration gaps. Defer adjacent cleanup and unrelated pre-existing defects.
5. **Do not reopen a settled design for code minimization alone.** Once correctness is established, minimization may simplify the current diff but must not introduce a new architecture, abstraction family, or dependency direction.
6. **Stop when the acceptance criteria are satisfied and the affected surface is coherent.** A self-review is successful when it proves the requested behavior is correct and the repair integrates cleanly into the affected design surface, not when it exhausts every possible improvement elsewhere.

Examples of discoveries that normally stay out of scope after the freeze:

- a nearby class that could be renamed more cleanly;
- a pre-existing duplicated helper unrelated to the invariant;
- a broader abstraction that could unify several modules;
- an optional performance optimization without evidence of a regression;
- another issue found while reading adjacent code that is independently actionable.

Examples that break the freeze and must be fixed:

- the new public enum value cannot be consumed by an existing required adapter;
- the fix passes the validator but fails at the persistence or transport boundary it is supposed to reach;
- the implementation violates a specification or architecture rule;
- a regression test reveals the original bug still exists through another required path.

## Contradiction reset and implementation-churn guard

Treat new evidence that invalidates a material premise differently from an ordinary review finding.

When source code, runtime evidence, authoritative documentation, or a user correction contradicts a premise that the current design depends on:

1. **Stop editing immediately.** Do not patch around the contradiction.
2. **Invalidate downstream conclusions.** Any design choice derived from the false premise must be reconsidered, even if parts of the implementation still compile.
3. **Return to ground truth and semantic-boundary proof.** Re-run Workflow steps 1–3 for the affected path.
4. **Remove superseded scaffolding before adding the replacement design.** Do not layer token flow, cookie flow, proxy flow, adapters, or wrappers on top of one another merely because earlier code already exists.
5. **Select one coherent design before resuming repository mutation.** State the decisive evidence internally and identify what was rejected.
6. **Preflight the complete change before pushing.** Re-read changed files, check references, and apply deterministic formatter/compiler feedback when available. Do not intentionally push transient compile-invalid or semantically contradictory states unless the user explicitly requested an exploratory prototype.

If two material design pivots occur in the same task, perform a mandatory full reset before a third attempt:

- reconstruct the end-to-end evidence map from source;
- list the premises that failed;
- identify the smallest remaining solution surface;
- verify that the new design does not depend on either rejected premise.

A user correction is evidence, not merely a requested syntax change. Revisit the assumption that produced the rejected implementation instead of only changing the visible code shape.

## Loop limit

Default budget for implementation work:

- one pre-implementation challenge/synthesis round;
- one post-implementation self-review;
- at most one targeted repair/verification pass for blockers or required integration gaps.

A second full challenge/synthesis round is allowed only when **new external evidence** invalidates a material premise: a user correction, failing runtime evidence, authoritative specification/documentation, or a concrete CI/test result. An internally discovered adjacent improvement is not sufficient reason to restart the full debate.

Stop when:

- No new material issue is discovered.
- The selected solution satisfies the hard constraints.
- Remaining trade-offs are understood.
- Required verification is defined or completed.
- Residual uncertainty is explicit.

Do not continue debating merely to produce more text.

## Escalation

Use the existing contradiction reset, scope freeze and loop limits. Do not create another retry budget. Stop mutation
and escalate when a material decision requires fresh approval, requirements or source evidence conflict, the root cause
remains unresolved after bounded investigation, a targeted repair does not resolve the same failure mechanism within
the existing loop limit, or required expertise, tooling or evidence is unavailable. Never weaken a quality gate,
broaden scope or repeat speculative edits to continue. Routine in-scope deterministic repairs remain allowed.

Reassess [execution risk](../lifecycle/ai-dlc.md#execution-risk) and distinguish a decision blocker from a capability
or external verification blocker. Record the task/unit, current revision, risk, approved scope, expected invariant,
observed evidence, attempted repairs and outcomes, required decision or capability, and remaining work in the existing
issue or native intent. Link exact evidence, not copied logs. Preserve the current coherent state and existing approval
provenance. Resume only with sufficient evidence, appropriate capability and required approval. If the capability is
unavailable, report the blocker to the maintainer; do not claim a model switch or completion.

## Code-review finding quality

A code-review finding should contain enough evidence to be actionable.

Before reporting one, establish:

- **Evidence:** the code, contract, test, log, or specification that supports it.
- **Trigger:** the concrete condition under which the problem appears.
- **Impact:** what becomes incorrect, unsafe, incompatible, or unnecessarily costly.
- **Direction:** the invariant or behavior the fix should restore; avoid prescribing a larger redesign unless necessary.
- **Confidence:** whether the evidence is direct or whether important uncertainty remains.

Use severity only when it helps prioritization:

- **Blocker:** cannot safely merge or ship without correction.
- **High:** material correctness, security, data, or compatibility risk.
- **Medium:** real defect or maintainability problem with bounded impact.
- **Low:** worthwhile improvement that does not materially threaten correctness.

Do not inflate severity to make a finding look important.

"No material finding" is a valid review result.

## Self-review before finalizing work

When reviewing your own work, assume implementation familiarity creates blind spots.

Re-evaluate from the perspective of a new reviewer:

1. Does the final diff solve the requested problem rather than the problem you drifted into solving?
2. Did the implementation preserve every stated constraint and non-goal?
3. Is there duplicated logic, a reimplemented library function, or a new abstraction that the repository already provides?
4. Did the fix move the failure elsewhere instead of restoring the underlying invariant?
5. Does the [Business Requirement Coverage Check](../../../.agents/skills/taskmigo-delivery/SKILL.md#business-requirement-coverage-check) cover all applicable affected scenarios, including negative paths and existing invariants exercised by the change? Identify missing scenarios from the specification independently of the diff, and verify that each test reaches the boundary whose contract it claims to prove.
6. Are tests strong enough to fail on the original defect or rejected alternative?
7. Are comments, documentation, generated files, and PR metadata still accurate?
8. Can the same behavior, invariants, and test coverage be preserved with less code or a smaller diff after seeing the complete implementation?
9. Does every new helper, abstraction, branch, layer, or configuration point earn its complexity compared with reusing or deleting code?
10. Can every cross-component assumption in the final design be traced to direct evidence about the exact artifact and consumer, rather than a framework feature or a similarly named concept?
11. Did any user correction or new evidence invalidate an earlier premise? If so, was all dependent implementation reconsidered rather than incrementally patched?
12. Is the branch free of superseded scaffolding from rejected designs and transient states that no longer serve the selected direction?
13. Has every new discovery been classified as blocker, required integration gap, adjacent improvement, or style/minimization only?
14. Am I about to expand scope because the new idea is better in general, or because the current task is actually incomplete without it?
15. Have I completed one full execution-surface scan so I do not discover obvious consumers only after starting CI?
16. Does the final code look like a coherent design, or like a sequence of patches accumulated around the defect?
17. If I removed the issue history, would the chosen ownership, abstractions, naming, and control flow still make sense on their own?
18. Did I choose the smallest coherent repair rather than either the smallest possible diff or an unnecessarily broad cleanup?

Apply the same evidence standard to your own implementation as to someone else's.

## Output discipline

The debate is an internal quality-control process.

Do not dump a role-play transcript or hidden chain-of-thought into the final response. Present the useful result:

- The selected direction.
- The decisive evidence.
- The material trade-offs.
- Surviving review findings.
- Residual risks or uncertainty.
- Verification performed or still required.

If the user explicitly asks to see the competing arguments, provide a concise decision record containing the strongest arguments and evidence for each option, not a private reasoning transcript.

## Loop control and readability

- Choose loop control for readability, maintainability and DX, not blanket prohibitions on `continue` or `break`.
- Use early, obvious `continue` guard clauses close to the condition when they reduce nesting and keep the main path linear. Avoid scattered, deeply nested or labeled jumps; extract a helper or restructure when several skip paths are hard to reason about.
- Use `break` when early termination materially clarifies intent over sentinel flags, extra state or nesting. Keep a small number of obvious exits near their conditions. Avoid scattered, deeply nested or labeled breaks or shortening code for its own sake; restructure the loop or extract a helper when exits become hard to trace.
- Remove redundant `UnnecessaryContinue` and `UnnecessaryBreak` findings without replacing useful guard clauses or early exits with artificial state or extra nesting solely to satisfy a style preference.
