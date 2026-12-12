---
type: Engineering Standard
title: "Workflow"
description: "Review designs against evidence and approved intent."
tags:
  - design
  - review
---

# Workflow

## 1. Establish ground truth

Before evaluating a solution, identify the evidence that constrains it:

- User requirements and explicit non-goals.
- Applicable repository instructions and specifications.
- Existing architecture and local conventions.
- For new or changed tooling, identify the existing command registry, public entry point, implementation owner and actual workflow callers before choosing where code belongs. Extend the existing entry point rather than introducing a parallel executable; document a justified exception only when its runtime boundary requires one. Verify the caller-to-entry-point contract in tests when practical.
- Relevant source code and changed lines.
- Tests, static-analysis results, logs, schemas, API contracts, or benchmarks.
- Compatibility, migration, security, operational, and developer-experience constraints.

Do not start from a preferred pattern and work backward.

## 2. Frame the decision

Write down internally:

- The objective.
- Hard constraints.
- Important soft constraints.
- Success criteria.
- Known unknowns.
- What must remain unchanged.

For a code review, also identify the behavior the code is trying to preserve or introduce and the invariants that should hold.

Create a compact internal scope ledger before implementation:

- **Must fix:** behavior required by the user, issue acceptance criteria, specification, or a blocker introduced by the selected change.
- **Must preserve:** existing behavior, compatibility, architecture, security, or operational constraints that cannot regress.
- **Not in scope:** adjacent cleanup, speculative improvements, unrelated refactors, and pre-existing defects that are not required to make the requested change complete.

Do not add an item to **Must fix** merely because it was discovered during self-review. It must be necessary to satisfy the requested outcome or prevent a regression introduced by the change.

## 3. Prove semantic boundaries before implementation

Before changing code for a non-trivial design that crosses components, protocols, processes, framework layers, or runtime ownership boundaries, build a compact evidence map for the path being changed.

For each relevant hop, establish:

- **Producer:** which component creates the value or state.
- **Artifact:** its exact representation, not a generic label such as "session", "auth", "context", or "request".
- **Transport:** how it moves to the next component.
- **Scope and lifetime:** origin/domain/path/process/request/transaction/worker scope where relevant.
- **Consumer:** which component actually interprets it.
- **Accepted mechanism:** what that consumer is configured to accept.
- **Transformation:** any proxy, adapter, decoder, exchange, serialization, or credential conversion between producer and consumer.

Verify application facts from source, configuration, executable behavior, or contracts. Verify framework behavior from the repository's pinned version or authoritative documentation when that behavior is material.

Do not substitute a framework capability for application proof. Examples:

- "Playwright shares cookies between a BrowserContext and its request client" does not prove the target API authenticates the cookie that happens to be present.
- "The browser is logged in" does not prove a different server process or security filter accepts the browser's session state.
- "The same host is used" does not prove two layers share the same session implementation.
- "The parser returns a document" does not prove the returned version/type matches the contract the application generated.

For authentication and session work, explicitly distinguish at least the relevant items among:

- browser/BFF session cookies;
- server HTTP-session cookies;
- OAuth/OIDC authorization transactions;
- access tokens;
- refresh tokens;
- ID tokens;
- application session handles.

Never use the word "session" alone as evidence that two components share authentication state.

Resolve every **decision-blocking unknown** before repository mutation. If a decisive boundary cannot be proven, stop at a decision record describing the missing evidence rather than implementing a speculative bridge, proxy, adapter, or authentication flow.

## 4. Produce the first candidate

Create the best initial answer from the evidence.

For implementation work, this is the proposed design or fix.

For review work, this is the initial set of findings and the current assessment of whether the change satisfies its intended behavior.

Do not finalize it yet.

## 5. Run the adversarial challenge

Run this challenge once before implementation for a non-trivial change. Challenge the candidate independently. Do not repeat the full challenge after each repository mutation; collect implementation evidence and use the designated post-implementation review in step 9.

Ask the relevant questions rather than mechanically applying every category:

- Can a concrete input or state make this incorrect?
- Does it violate a documented contract, invariant, or repository rule?
- Does it silently change behavior outside the requested scope?
- Can failure leave data, state, or external effects partially applied?
- Are concurrency, ordering, retries, idempotency, or transaction boundaries relevant?
- Does it weaken authentication, authorization, validation, isolation, or information handling?
- Does it create API, schema, wire-format, or backward-compatibility risk?
- Does it add unnecessary abstraction, duplication, coupling, or maintenance burden?
- Can the same behavior and invariants be achieved with less new code or a smaller diff?
- Does any new helper, wrapper, class, branch, configuration, or layer duplicate behavior already provided by the language, framework, standard library, dependency, or repository?
- Is there a simpler solution that preserves the same guarantees?
- Is a performance claim measured, or only assumed?
- Can the design be operated and diagnosed when it fails?
- Are tests exercising the real failure boundary rather than merely the happy path?
- Could an apparent finding be intentional, unreachable, already guarded, or contradicted by stronger evidence?

For every potential review finding, attempt to construct a plausible disproof before reporting it.

## 6. Generate credible alternatives

For a non-trivial decision, identify at least one strong alternative.

For implementation work, one credible alternative should be a behavior-equivalent smaller implementation whenever one plausibly exists. Search in this order:

1. Delete code made unnecessary by the change.
2. Reuse an existing language, framework, library, or repository primitive.
3. Simplify control flow or data flow.
4. Remove a redundant helper, wrapper, layer, configuration point, or indirection.
5. Localize the fix to the violated invariant instead of broadening the design.

Other credible alternatives include moving validation or ownership to a better boundary, preserving the existing design and fixing only the violated invariant, deferring optimization until measurement exists, or doing nothing when the alleged problem is not supported by evidence.

Do not add alternatives solely to satisfy this step. They must be technically credible. Do not count compressed syntax, removed tests, weakened validation, or hidden complexity as a smaller implementation.

## 7. Compare using explicit criteria

Compare the candidate and credible alternatives against the decision criteria that actually matter.

Typical criteria include:

- Correctness and invariant preservation.
- Failure behavior and recoverability.
- Security.
- Compatibility.
- Simplicity.
- Implementation surface: new code, changed code, branches, abstractions, indirection, and files touched.
- Maintainability.
- Consistency with the existing architecture.
- Developer experience.
- Operability and observability.
- Testability.
- Performance when performance is materially relevant and supported by evidence.

Avoid fake precision. Numerical scores are unnecessary unless the problem genuinely provides measurable weights.

If one option is strictly worse on the material criteria, discard it. If the trade-off depends on an unresolved product or architectural preference, state that uncertainty instead of manufacturing certainty.

## 8. Apply the seamless-repair test

Before freezing the direction, evaluate the candidate as if the defect had never existed and the code were being designed correctly today.

Ask:

- Would this solution still be the natural design if there were no historical bug to patch around?
- Does the fix live at the invariant-owning boundary, or is it compensating elsewhere because that was easier to edit?
- Does it reuse the codebase's existing abstractions and dependency direction, or introduce a one-off path that future maintainers must remember?
- Does the resulting code read uniformly with its neighbors, without "except for this bug" branches, duplicated policy, adapter-specific workarounds, or unexplained asymmetry?
- If the changed code were shown without the issue history, would a reviewer reasonably believe it had been designed this way from the beginning?

A repair may be larger than the absolute minimum diff when the extra change is required to restore a coherent invariant and remove visible patchwork. Conversely, do not broaden the task merely to beautify unrelated pre-existing code. The target is the **smallest coherent repair**, not the fewest changed lines and not a general cleanup.

Use the tailoring metaphor internally: after repair, the "fabric" should look whole and purpose-made. If the functionality works but the repair leaves obvious seams, mismatched pieces, or accumulated patches in the affected design surface, the solution is not finished yet.

## 9. Synthesize and freeze the final direction

The Synthesizer must explicitly decide internally whether to:

- Keep the initial proposal.
- Modify it.
- Replace it with an alternative.
- Report that the evidence is insufficient for a confident decision.

The final recommendation should be traceable to decisive evidence and constraints.

For implementation work, this decision is the **scope freeze**. Record the selected invariant, the files or boundaries expected to change, and the acceptance criteria that will prove completion. From this point onward, do not reopen architecture exploration because of an interesting adjacent improvement.

For code review findings, report only findings that survive the challenge pass.

## 10. Verify the synthesized result

Before considering the review or implementation complete, challenge the synthesized result one more time with emphasis on regression risk:

- Re-read the actual changed files, not only the intended design.
- Check error and boundary cases.
- Check references affected by renames or moves.
- Check compatibility and migration paths where applicable.
- Check tests and static-analysis coverage.
- Check documentation and generated artifacts that can become stale.
- Check pull-request title, description, issue linkage, and checklist when repository instructions require them.
- Check for unrelated scope drift introduced while fixing review findings.
- Re-run the minimization challenge against the final diff: every new helper, abstraction, branch, layer, and configuration point should justify why a smaller behavior-equivalent implementation is worse.
- Run the seamless-repair test on the final diff: verify that the affected design surface has no new special-case seams, duplicated policy, ownership leaks, asymmetric handling, or workaround-shaped abstractions that exist only because of the bug.

Classify every finding from this post-implementation pass before changing code:

- **Blocker:** the requested behavior is still wrong, unsafe, incompatible, incomplete, or the current change introduced a regression. Fix it in one batch.
- **Required integration gap:** the selected change cannot work end to end without the adjacent change. Fix it in the same batch, then verify once more.
- **Adjacent improvement:** useful but not necessary for the requested outcome. Do not expand the current implementation; record it for follow-up when appropriate.
- **Style/minimization only:** apply it only if it is deterministic, low-risk, and does not trigger a new design/CI cycle.

After fixing blockers or required integration gaps, perform one targeted verification of the affected invariant. Do not restart the full proposer/challenger/synthesizer workflow unless new external evidence invalidates a material premise.
