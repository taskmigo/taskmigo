---
type: Engineering Standard
title: "Review standards"
description: "Construction and verification review standards."
tags:
  - review
  - delivery
---

# Review standards

Apply to every code and PR review, every meaningful self-review before declaring work complete, and choices with real trade-offs (design, root cause, repair strategy, "best" option). Skip debate for trivial mechanical work. In a native review stage, reuse upstream findings and records and cover only the gaps; do not dispatch a second reviewer for the same scope. An upstream READY does not waive a repository blocker.

## Principles

- Treat the first answer as a hypothesis: re-read requirements and evidence, then try to break it.
- Evidence (source, specs, tests, logs, contracts, benchmarks, conventions) outranks preference. Keep facts and assumptions apart.
- Compare against the strongest credible alternative, including a smaller one.
- Disprove your own findings before reporting them.
- Prove the runtime boundary before editing ([design workflow](design-workflow.md#prove-semantic-boundaries)).
- Prefer a repair that fits the surrounding design over a visible patch.

## Budget and scope freeze

- One pre-implementation challenge, one post-implementation self-review, at most one targeted repair and verification pass.
- Another full challenge is allowed only when new external evidence (user correction, runtime failure, authoritative source, CI result) breaks a material premise. Do not restart review after each edit, formatting change or CI status.
- After the direction is chosen, scope is frozen: the request, acceptance criteria, specification and regressions from your change. Before the first push, scan direct consumers once (adapters, serializers, switches, persistence binders, generated artifacts, tests).
- Classify later findings before editing:

| Class                                                                | Action                                                                     |
| -------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Blocker: wrong, unsafe, incompatible, incomplete or a regression     | Fix in one batch                                                           |
| Required integration gap: change does not work end to end without it | Fix in the same batch                                                      |
| Adjacent improvement                                                 | Do not expand; record follow-up                                            |
| Style or minimization only                                           | Apply only if deterministic and low-risk, without a new design or CI cycle |

Stop when no new material issue appears, constraints are met, trade-offs and residual uncertainty are stated, and verification is defined or done.

## Contradiction reset

When evidence breaks a premise the design depends on: stop editing, discard conclusions derived from it, re-establish evidence for that path, remove superseded scaffolding, then choose one design. Preflight before pushing; do not push knowingly broken states unless asked for a prototype. After two material pivots, rebuild the evidence map and list failed premises before a third attempt.

## Self-review before finalizing

Read the final diff as a new reviewer:

1. Does it solve the requested problem and keep every constraint and non-goal?
2. Does it restore the invariant at its owning boundary rather than move the failure?
3. Do tests fail on the original defect and reach the boundary they claim? Apply the [coverage check](../../../.agents/skills/taskmigo-delivery/SKILL.md#business-requirement-coverage-check) from the specification, not the diff.
4. Is every new helper, layer, branch or option necessary, with no duplicate of an existing primitive and no leftovers from rejected designs?
5. Is every cross-component assumption backed by direct evidence?
6. Are comments, docs, generated files and PR metadata accurate?

## Code-review findings

Each finding states evidence, trigger, impact, the invariant to restore and confidence. Severity, when useful: **Blocker** (cannot merge), **High** (material correctness, security, data or compatibility risk), **Medium** (bounded real defect), **Low** (worthwhile). Do not inflate. "No material finding" is valid.

## Escalation

Stop mutation and escalate when a decision needs fresh approval, requirements or evidence conflict, the root cause stays unresolved after bounded investigation, a targeted repair does not fix the same mechanism within the budget, or expertise, tooling or evidence is unavailable. Never weaken a gate, widen scope or guess to continue; routine deterministic in-scope repairs remain allowed.

Reassess [execution risk](../../../.agents/skills/taskmigo-delivery/SKILL.md#execution-risk). Record in the issue or intent: unit, revision, risk, approved scope, invariant, evidence links, attempts, needed decision or capability, remaining work. Resume only with evidence, capability and approval. Never claim a model switch or completion.

## Output

Report the chosen direction, decisive evidence, trade-offs, surviving findings, residual risk and verification. No role-play transcript or private reasoning; if asked for the alternatives, give a short decision record.

## Loop control and readability

Choose loop control for readability; `continue` and `break` are not banned. Use obvious early guards and exits near their conditions; avoid scattered, deeply nested or labeled jumps (extract a helper instead). Remove redundant `UnnecessaryContinue` and `UnnecessaryBreak` findings without adding flags or nesting.
