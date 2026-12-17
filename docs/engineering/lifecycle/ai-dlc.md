---
type: Engineering Standard
title: "AI-driven development"
description: "Taskmigo delivery lifecycle, approvals and evidence ownership."
tags:
  - delivery
  - ai-dlc
---

# AI-driven development

Taskmigo uses the upstream [AWS AI-DLC workflow engine](https://github.com/awslabs/aidlc-workflows) for structured
AI-assisted engineering. The version in [`.aidlc-version`](../../../.aidlc-version) is shared by the team. The native
engine manages adaptive workflows, human interaction, intent state and audit evidence. It is a development tool, not
a Taskmigo application dependency.

## ChatGPT Chat (no CLI required)

Chat is a first-class Taskmigo workflow, not an official AWS native harness. The root repository instructions activate
[`aidlc-chat`](../../../.agents/skills/aidlc-chat/SKILL.md) for non-trivial connector-only work. Start with a normal
request such as `Implement issue #123` or `Continue issue #123`. No slash command, native hooks, or Work mode is
required. A GitHub connection with access to the repository is required for durable state and implementation.

The agent uses the same profile guidance and delivery rules as the native engine. It records material stage
transitions as issue comments and references existing proposals, PRs, and CI evidence. The checkpoint does not
authorize a stage or certify a check. Human approval in the current conversation is valid for the exact proposal;
a new session must reconfirm a material decision if independent human approval cannot be verified. Delegated GitHub
identities can make agent-written comments appear human-authored, so comment authorship alone is not sufficient.

### Skill transparency

See [communication and checkpoints](chat-checkpoints.md#skill-transparency).

### Checkpoint contract

See the [checkpoint contract](chat-checkpoints.md#checkpoint-contract).

## Native setup

See [Native setup](native-setup.md).

## Choose a workflow

Use the [upstream profiles](https://awslabs.github.io/aidlc-workflows/guide/workflow-profiles/) rather than maintaining
a second profile engine. Chat uses these profiles as risk-based guidance; native harnesses execute the upstream stages.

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

Choose a deeper route when risk or ambiguity demands it. For research-only work, stop at the approved investigation
deliverable rather than starting implementation. A profile never overrides Taskmigo rules or required checks.

For native execution, start in Copilot chat:

```text
/aidlc bugfix Investigate issue #123. Apply the Taskmigo delivery skill and repository instructions.
```

In Codex, use `$aidlc` instead. Replace the example issue number with the actual issue. Ask the agent to use
[`taskmigo-delivery`](../../../.agents/skills/taskmigo-delivery/SKILL.md) for repository-specific delivery policy.

## Execution risk

Classify each non-trivial task and, when decomposed, each implementation unit by its required reasoning and risk.
Execution risk is independent of the upstream workflow profile, harness, model vendor and model name. It is not an
approval, lifecycle stage, or permission to skip verification.

| Risk                         | Criteria                                                                                                                                                                                              |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1 — Deterministic execution | A known procedure, bounded owner and expected outcome, with deterministic verification and no material design decision.                                                                               |
| R2 — Bounded reasoning       | An approved requirement and stable contracts, with scoped implementation or diagnosis requiring source and test analysis.                                                                             |
| R3 — Critical reasoning      | A material unresolved design decision, security or authorization change, architecture boundary, transaction or concurrency semantics, conflicting requirements, or unresolved cross-subsystem impact. |

Check R3 conditions first. If material risk or the necessary evidence cannot be established, treat execution as R3
and resolve the uncertainty before editing. Otherwise use R1 only when all its criteria hold, and R2 for bounded
reasoning. File count and task labels are not sufficient evidence of low risk. Reassess on material scope or evidence
changes. After an R3 decision is explicitly approved, its bounded execution units may qualify as R1 or R2; the
original critical decision and required review remain binding.

Select execution capability appropriate for the risk and observed evidence. If it is unavailable, follow the
[escalation protocol](../standards/review.md#escalation); never lower risk or bypass a gate to fit the available capability.
A model name or reasoning setting is not proof of competence. Record risk and its concise rationale in the existing
plan or intent, not in a new state schema.

## Delivery and evidence

Inception establishes intent, acceptance criteria, design and approval. Construction implements the approved scope,
tests changed invariants and applies the repository review standards and CI runbook. The delivery gate requires
current-head GitHub evidence and an accurate PR. Deployment and merge remain separately authorized maintainer actions.

| Artifact                           | Owner                                                                                                    |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Intent and acceptance criteria     | GitHub issue                                                                                             |
| Product behavior                   | [Product Specification](../../index.md#product-specification) and the same reviewed application revision |
| Design and human approval          | AI-DLC intent and linked issue or decision record                                                        |
| Source and regression tests        | Implementation branch                                                                                    |
| Review and implementation evidence | Pull request                                                                                             |
| Required verification              | GitHub Actions for the current head SHA                                                                  |
| Resume state and audit trail       | Upstream AI-DLC intent or linked GitHub issue checkpoints                                                |
| Durable engineering rules          | Repository instructions, standards, runbooks and deterministic checks                                    |

Resume an existing intent instead of recreating it. Re-read the approved scope, current branch, PR head, and relevant
verification evidence. A changed head invalidates the old verification result. Treat material design changes as
requiring fresh approval.

Keep generated harness runtime and machine-local configuration out of product PRs. Inspect `git status` after
configuration, preserve repository-owned instructions, and stage explicit paths rather than using `git add -A`.
Follow upstream artifact ownership for shared intent records and audit shards; review their contents before committing.
Never commit credentials, personal data, unrestricted logs, local cursors or machine-local runtime state. Reference
existing issue, specification and CI evidence rather than duplicating it. Chat agents disclose that native hooks
and gates were not executed.

## Lifecycle and repository policy ownership

Native AI-DLC (pinned to [v2.11.5](https://github.com/awslabs/aidlc-workflows/tree/v2.11.5)) owns generic lifecycle execution: profiles, planning, human approval, independent review, testing strategy, construction, build/test and learning when scheduled. Chat uses the explicit checkpoint adapter rather than emulating native hooks. Both modes follow the same repository policy through the delivery and lifecycle adapters: [taskmigo-delivery](../../../.agents/skills/taskmigo-delivery/SKILL.md) and [aidlc-chat](../../../.agents/skills/aidlc-chat/SKILL.md). Product requirement work also uses [product-specification-writer](../../../.agents/skills/product-specification-writer/SKILL.md) for domain-specific authoring and semantic review, not as a lifecycle adapter.

| Responsibility                                                                            | Owner                                                                                                               |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Generic native lifecycle                                                                  | Pinned upstream AI-DLC stages and protocols                                                                         |
| Connector-only lifecycle and checkpoint                                                   | Chat adapter                                                                                                        |
| Repository-specific delivery obligations                                                  | Shared delivery policy                                                                                              |
| Semantic-boundary proof, scope freeze, minimization and direct-consumer preflight         | [Review standards](../standards/review.md)                                                                          |
| Current-head PR/CI evidence, commit ownership, metadata and canonical artifact procedures | [CI runbook](../../runbooks/ci/README.md)                                                                           |
| Bulk Git tree writes, expected-head leases and mutation budgets                           | [Connector runbook](../../runbooks/github-connector.md)                                                             |
| Spring test conventions and templates; JEP 467 Java documentation                         | [Server testing](../server/testing.md) and [Java documentation](../server/java-documentation.md)                    |
| Human-readable reusable discoveries and mistakes                                          | [Knowledge maintenance](../standards/knowledge-maintenance.md); native Learnings for human corrections when enabled |

The root AGENTS.md is the bootstrap. Applicable AGENTS.md and CONTRIBUTING.md define repository constraints; delivery policy routes the standards and runbooks when relevant. Native stages reuse matching evidence rather than triggering parallel ceremonies or repeating generic review/testing. An upstream READY result does not prove repository checks passed. Chat applies the same repository-specific checks directly. Historical design plans remain evidence, not active workflow instructions.

Re-evaluate upstream capabilities when upgrading the pin; never infer equivalence from a similarly named capability. The repository does not implement a second native workflow engine or vendored runtime.

## Generated artifact impact check

Every profile must apply the [delivery check](../../../.agents/skills/taskmigo-delivery/SKILL.md#generated-artifact-impact-check-mandatory). Plan affected outputs, generate in dependency order before the final push, review the diff and verify the resulting head. When local generation is unavailable, record pending work in the issue or intent before a draft push and follow the [canonical CI procedure](../../runbooks/ci/evidence.md#prevent-stale-generated-artifacts). Pending generation blocks Ready.

## Continuous knowledge development

Chat and native agents start with the [task index](../../index.md) and apply [knowledge maintenance](../standards/knowledge-maintenance.md) before the final push or investigation handoff. Update the owner, record a scoped follow-up or explain why the PR needs no documentation change.

Apply [incident prevention](../standards/knowledge-maintenance.md#incident-driven-regression-prevention) during discovery and delivery. Preserve executable guards. Each applicable regression needs current-head evidence or an explicit scoped maintainer deferral before Ready.

## Verification and upgrades

The AI-DLC CI workflow verifies release provenance, projects each supported harness into a separate disposable
checkout, and checks that repository-owned instructions, adapters, standards, runbooks and CI files are preserved. It does not call a model,
grant hook trust, or run an interactive lifecycle.

Before treating this rollout as complete, run an interactive pilot in Chat and both native harnesses: start a focused
bugfix, approve the proposed scope, reject and revise a material change, resume the intent in a fresh session, and
verify the final PR against its current head SHA. Confirm that an agent cannot substitute its own approval for the
maintainer's response. In Chat, open a new conversation, resume the issue, verify that the old approval is not
silently trusted, and confirm a stale head cannot advance verification. Record actual outcomes and any missing hook
capabilities in the tracking issue.

For upgrades, change the shared version in a focused PR and rerun the integration checks. Preview configuration
changes using `aidlc config --dry-run` and inspect any proposed changes to repository-owned files. Use the upstream
pin and refresh commands rather than editing the generated engine. Keep existing product CI requirements unchanged.
