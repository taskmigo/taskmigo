---
type: Engineering Standard
title: "AI-driven development"
description: "Taskmigo delivery lifecycle, approvals and evidence ownership."
tags:
  - delivery
  - ai-dlc
---

# AI-driven development

Taskmigo uses the upstream [AWS AI-DLC engine](https://github.com/awslabs/aidlc-workflows), pinned in [`.aidlc-version`](../../../.aidlc-version) (currently [v2.11.5](https://github.com/awslabs/aidlc-workflows/tree/v2.11.5)). It is a development tool, not an application dependency. Native AI-DLC owns profiles, planning, human approval, independent review, testing strategy, construction and learning when scheduled; the repository does not vendor or reimplement it.

## ChatGPT Chat (no CLI required)

Chat is a first-class workflow, not a native harness: use [`aidlc-chat`](../../../.agents/skills/aidlc-chat/SKILL.md) with a normal request such as `Implement issue #123`. It needs repository access through a GitHub connection.

## Native setup

See [Native setup](native-setup.md). Start with `/aidlc bugfix Investigate issue #123. Apply the Taskmigo delivery skill.` in Copilot or Claude Code, or `$aidlc` in Codex.

## Choose a workflow

Use the [upstream profiles](https://awslabs.github.io/aidlc-workflows/guide/workflow-profiles/); Chat treats them as risk guidance.

| Work                                   | Starting profile                        |
| -------------------------------------- | --------------------------------------- |
| Small, well-understood change          | `express`                               |
| Known defect or regression             | `bugfix`                                |
| Behavior-preserving refactor           | `refactor`                              |
| Feature with material design decisions | `classic` or `feature`                  |
| Security-sensitive design              | `enterprise` or a reviewed custom route |
| Focused vulnerability fix              | `security-patch`                        |
| CI or infrastructure changes           | `infra` or `bugfix` for a known defect  |
| Feasibility experiment                 | `poc`                                   |

Go deeper when risk or ambiguity demands. Research-only work stops at the deliverable. A profile never overrides repository rules, approval or checks.

## Execution risk

Classify each non-trivial task or unit, independently of profile, harness, vendor or model. It is not an approval, a stage or permission to skip verification.

| Risk                         | Criteria                                                                                                                                                                                              |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1 — Deterministic execution | A known procedure, bounded owner and expected outcome, with deterministic verification and no material design decision.                                                                               |
| R2 — Bounded reasoning       | An approved requirement and stable contracts, with scoped implementation or diagnosis requiring source and test analysis.                                                                             |
| R3 — Critical reasoning      | A material unresolved design decision, security or authorization change, architecture boundary, transaction or concurrency semantics, conflicting requirements, or unresolved cross-subsystem impact. |

Check R3 first. If risk or evidence cannot be established, treat it as R3 and resolve before editing. R1 needs all its criteria; otherwise R2. File count and labels do not prove low risk. Reassess when scope or evidence changes. After an R3 decision is approved, its bounded units may be R1 or R2; the decision and required review still bind.

Match capability to risk and observed evidence; a model name or setting is not proof. If unavailable, [escalate](../standards/review.md#escalation): never lower risk or bypass a gate. Record risk and rationale in the existing plan or intent.

## Delivery and evidence

Inception: intent, acceptance criteria, design, approval. Construction: approved scope, tests of changed invariants, review standards and CI runbook. Delivery: current-head evidence and an accurate PR. Merge and deploy are separate maintainer actions.

| Artifact                       | Owner                                                                                  |
| ------------------------------ | -------------------------------------------------------------------------------------- |
| Intent and acceptance criteria | GitHub issue                                                                           |
| Product behavior               | [Product Specification](../../index.md#product-specification) at the reviewed revision |
| Design and human approval      | AI-DLC intent and linked issue or decision record                                      |
| Source and tests               | Implementation branch                                                                  |
| Review evidence                | Pull request                                                                           |
| Required verification          | GitHub Actions for the current head SHA                                                |
| Resume state and audit         | Upstream intent or issue checkpoints                                                   |
| Durable rules                  | Instructions, standards, runbooks, deterministic checks                                |

Resume an existing intent: re-read scope, branch, head and evidence. A changed head invalidates verification; material design changes need fresh approval.

Keep generated harness runtime and local configuration out of product PRs: check `git status`, stage explicit paths (not `git add -A`), review shared intent and audit records, and never commit credentials, personal data, raw logs or local state.

## Lifecycle and repository policy ownership

[AGENTS.md](../../../AGENTS.md) is the bootstrap. [taskmigo-delivery](../../../.agents/skills/taskmigo-delivery/SKILL.md) routes repository standards, runbooks, skills and the [generated artifact check](../../../.agents/skills/taskmigo-delivery/SKILL.md#generated-artifact-impact-check-mandatory) for both modes. Historical plans are evidence, not instructions. Re-evaluate upstream capabilities when upgrading; similar names do not imply equivalence.

## Verification and upgrades

AI-DLC CI verifies release provenance, projects each supported harness into a disposable checkout and checks repository files are preserved. It does not call a model, grant hook trust or run a lifecycle.

Before treating this rollout as complete, pilot Chat and each native harness: start a bugfix, approve, reject and revise a material change, resume in a fresh session, verify the final head. Confirm the agent cannot approve for the maintainer; in Chat, confirm an old approval is not trusted and a stale head cannot advance. Record outcomes and missing hooks in the tracking issue.

Upgrade the pin in a focused PR and rerun checks. Preview with `aidlc config --dry-run`, use the upstream pin and refresh commands, do not edit the generated engine, and keep product CI requirements.
