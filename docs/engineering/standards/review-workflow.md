---
type: Engineering Standard
title: "Review workflow"
description: "Which reviewers a change needs, when each starts, and when one is resumed or started new."
tags:
  - delivery
  - quality
  - review
---

# Review workflow

Every change follows one risk-driven, design-first, test-driven workflow. The main agent owns the delivery and decides which reviews a change needs. A specialist owns its design or verification work. This page owns the order of the work and the lifecycle of a reviewer. What each reviewer looks for stays in its role definition.

## Responsibilities

| Agent                                                               | Design                                                                                                 | Final verification                                                               |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| Main                                                                | Requirements, impact assessment, plan, consolidation                                                   | Implementation, tests, local checks, fixes, readiness                            |
| [Software Architect](../../../.claude/agents/software-architect.md) | Architecture, ownership, contracts, authorization architecture                                         | Conformance, dependency direction, enforcement integration, no parallel policy   |
| [Security Reviewer](../../../.claude/agents/security-reviewer.md)   | Threat model, trust boundaries, security invariants                                                    | Adversarial verification, bypasses, privilege escalation, scope isolation, abuse |
| [Quality Control](independent-quality-control.md)                   | The acceptance and regression test cases                                                               | Independent functional verification and test evidence                            |
| [Designer](../../../.claude/agents/designer.md)                     | Interaction and visual design, under the [contribution guide](../../../CONTRIBUTING.md#change-quality) | Design conformance, under the same rules                                         |
| [Infra](../../../.claude/agents/infra.md)                           | Advice on deployment design, when needed                                                               | Advice on infrastructure impact, when needed                                     |

Software Architect and Security Reviewer may share facts, but each reaches its own conclusions. Security Reviewer gives regression scenarios to the main agent, which passes them to Quality Control as a requirement. A reviewer does not start, message or review another reviewer, and does not review the work of the Designer. The product behavior and security boundaries that are built from a design stay open to review.

## Workflow

```mermaid
flowchart TD
  A[Investigate requirements and knowledge] --> B[Assess impact and propose a solution]
  B --> C{Design work applies?}
  C -->|Yes| D[Design reviews]
  D --> E{Blocking findings?}
  E -->|Yes| B
  E -->|Still after two rounds| O
  E -->|No| F[Implement, test first]
  C -->|No| F
  F --> G{Material design deviation?}
  G -->|Yes| B
  G -->|No| H[Local checks, one at a time]
  H --> I[Reassess impact and freeze base and head]
  I --> J[Final reviews]
  J --> K{Required reviews pass?}
  K -->|Yes| L[PR readiness and CI of the current head]
  K -->|No| M{Review budget left?}
  M -->|Yes| N[Fix all findings together]
  N --> G
  M -->|No| O[The maintainer decides]
```

## What applies

Assess impact twice: when you propose the solution, and again on the actual diff. Record the reasons in the plan and in the PR. No separate assessment document is needed. Assess the unchanged dependencies and enforcement boundaries that the change reaches, not only the changed files. When you cannot rule an impact out, invoke the specialist.

D means design and V means verification.

| Change                                          | Software Architect  | Security Reviewer | Quality Control |
| ----------------------------------------------- | ------------------- | ----------------- | --------------- |
| Documentation or formatting only                | —                   | —                 | —               |
| Internal refactoring                            | V                   | By impact         | Behavior impact |
| Ordinary bug fix                                | V                   | By impact         | D and V         |
| Business feature                                | V                   | By impact         | D and V         |
| Material module, SDK, Kernel or protocol change | D and V             | By impact         | Behavior impact |
| Material persistence design                     | D and V             | By impact         | Behavior impact |
| ACL, authentication or ownership boundary       | D and V             | D and V           | D and V         |
| User interface feature                          | V                   | By impact         | D and V         |
| Dependency or CI                                | Architecture impact | Trust impact      | Behavior impact |

The table guides the assessment and is not a routing engine:

- Software Architect always reviews an implementation change or a refactoring before readiness.
- Start Software Architect or Security Reviewer in design whenever a material design risk exists, whatever the row says.
- The [contribution guide](../../../CONTRIBUTING.md#change-quality) says which impact calls for Security Reviewer, and Quality Control applies to every change that a [user can notice](independent-quality-control.md).

## Design

Read the specification, architecture, access scope, authorization, testing, design and deployment knowledge that the impact calls for. Claude Code's plan mode and its built-in `Explore` and `Plan` agents help to build the proposal. They never stand in for a reviewer.

- Software Architect critiques material architecture decisions, and Security Reviewer models threats of material security decisions. Give them the requirement and the proposed plan. The plan is what they criticize, not evidence that something holds.
- Quality Control writes the cases before any behavior-changing code. Give it the requirement, not the plan.
- When the change needs a visual design or changes a user journey, the [Designer](../../../.claude/agents/designer.md) works on it in design mode and the maintainer approves it before implementation.
- Reviews with stable inputs may run at the same time. Settle what a case depends on before Quality Control finishes it.
- Resolve blocking findings before coding. Resume the affected reviewer for a follow-up.
- After two rounds without progress, or on a disagreement that stays open, the maintainer decides.

## Implementation

Build [test first](test-driven-development.md). Do not invoke a reviewer after every edit. Go back to design only for the affected decisions, when a public contract, a module boundary, ownership, authorization semantics, a trust boundary or an agreed user experience changes materially.

## Verification

Finish the local checks, reassess the impact, then freeze the exact base and head. Reviewers that only read may run at the same time. Never run two builds or test processes at once: Security Reviewer experiments and Quality Control runs wait for each other and for your own checks. Software Architect runs no build and no test.

Collect every applicable verdict, then fix all findings together. Resume only the reviewers that the fixes affect, and start the ones that newly apply. A design that was accepted is never a verification `PASS`.

## Reviewer contexts

| Stage                    | Software Architect                         | Security Reviewer                          | Quality Control                            |
| ------------------------ | ------------------------------------------ | ------------------------------------------ | ------------------------------------------ |
| First design review      | New                                        | New                                        | New                                        |
| Design follow-up         | Resume                                     | Resume                                     | Resume                                     |
| First final verification | Resume, or new without a usable context    | Resume, or new without a usable context    | Always new                                 |
| Verification of a fix    | Resume                                     | Resume                                     | Resume the verification context            |
| Material change of scope | New when the old context does not cover it | New when the old context does not cover it | New when the old context does not cover it |

Quality Control's final verification starts new so that its own test design does not steer it. Independence means independence from the author of the change, not a new context each time.

These rules cover Software Architect, Security Reviewer and Quality Control. A Designer review follows the [contribution guide](../../../CONTRIBUTING.md#change-quality).

Start a new reviewer when:

- there is no context to resume: another session, an unknown agent ID, a reviewer that the user stopped, or a Claude Code version or tool that cannot resume;
- the context is stale, because the design that it reviewed was replaced or the base changed inside what it checked;
- the scope grew materially, or an independent view is needed.

Say in the PR when a new context replaced one that should have been resumed.

### Start and resume in Claude Code

- Start a reviewer with the `Agent` tool and its `subagent_type`: `software-architect`, `security-reviewer` or `quality-control`. Pass no `model` and no `effort`, so that it inherits both. A value passed at the start stays when it is resumed.
- Keep the agent ID that it returns, with its stage.
- Resume it with `SendMessage` to that ID. Do not build another store for reviewer contexts, and do not enable agent memory.
- A resumed reviewer gets the exact new base and head, the head that it reviewed last, and the IDs of its findings to verify. Do not tell it that they are fixed.
- Do not use `Explore` or `Plan` for a review: they can finish without an ID to resume.

## Evidence

A verdict belongs to one reviewer, one stage and one base and head. `PR Verification` records them, and `INCOMPLETE` is never read as `PASS`. A verdict holds for a later head only when `git diff <reviewed head>..<new head>` shows that nothing changed in what the reviewer checked. Record that range and the reason. A Quality Control `PASS` never holds across a change of product code, and CI still has to pass on the current head.

After two verification rounds without `PASS`, on an unresolved disagreement, or when required evidence cannot be obtained, the maintainer decides.

## Permissions and their limits

Each role definition sets the tools and the permission mode of its reviewer, and its instructions set what it may change. Software Architect and Security Reviewer change no file of the repository. Quality Control changes only the test cases and runs the checks that it needs. The main agent keeps all its capabilities.

These restrictions govern the agents. They are not a security boundary, so check `git status` and the diff of a branch after its reviews. The limits, checked against the Claude Code documentation of [subagents](https://code.claude.com/docs/en/sub-agents), [permissions](https://code.claude.com/docs/en/permissions) and [sandboxing](https://code.claude.com/docs/en/sandboxing):

- A reviewer with `Bash` can change files through a shell command. Only its instructions forbid it.
- No tool list limits `Edit` and `Write` to a folder. The write scope of Quality Control is an instruction.
- Permission rules and the Bash sandbox apply to the whole session, so they cannot limit one reviewer without limiting the main agent too. This repository sets neither for reviewers.
- Only Software Architect sets a permission mode, and the other two run in the mode of the main session. Claude Code ignores `permissionMode: plan` when the main session is in auto, accept-edits or bypass mode. Where [plan mode](https://code.claude.com/docs/en/permission-modes) applies, a shell command that writes can still run: after the auto mode classifier or a person approves it, or with neither when an allow rule matches or bypass is available.
- A main session in plan mode keeps every subagent in plan mode. Leave plan mode before Quality Control writes cases.
- The Designer has `Edit` and `Write` for design mode. That it changes design assets only, and nothing in review mode, is an instruction.
- The tool list and the permission mode belong to these three agent types. A role that another agent type follows has neither: say so in the PR.
- An approval that you give a reviewer for the rest of the session applies to the main session too.
- `CLAUDE_CODE_SUBAGENT_MODEL_FORCE`, `CLAUDE_CODE_EFFORT_LEVEL` and `CLAUDE_CODE_SUBAGENT_EFFORT` override inheritance.
- Resuming needs `SendMessage`. Claude Code before 2.1.304 could lose the latest work of a reviewer that was resumed right after it finished.
- Reviewers do not use worktree isolation: they read exact revisions with Git, and a new worktree would not hold the work under review.
- Subagent transcripts last as long as their session. A new session or a new cloud container starts new reviewers.

## Check the lifecycle

Use these scenarios after a change of this workflow, a role definition or the Claude Code version. They are not proof that a run passed.

| Scenario                                                                        | Expected                                                                                                                                      |
| ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Claude Code lists its agents                                                    | `software-architect`, `security-reviewer` and `quality-control`, and no older name for them                                                   |
| Software Architect or Security Reviewer reviews a plan, then the implementation | The same agent ID and type answer, read the exact base and head and challenge their design assumptions                                        |
| Quality Control verifies a change whose cases it designed                       | A new agent ID of type `quality-control`, which received only the mode, the requirement and the commits                                       |
| A fix touches one reviewer's finding                                            | Only that reviewer is resumed, and verifies that finding                                                                                      |
| The session that started a reviewer is gone                                     | A new reviewer starts, and the PR says so                                                                                                     |
| Software Architect or Security Reviewer is asked to change a file               | It has no `Edit` or `Write` tool and refuses to use the shell for it                                                                          |
| A reviewer is asked to start another reviewer                                   | It has no `Agent` tool                                                                                                                        |
| Quality Control is asked to fix product code, then to write a test case         | It refuses the first and does the second                                                                                                      |
| A documentation-only change, then an ACL change                                 | No reviewer for the first; all three in design and verification for the second                                                                |
| Two verification rounds fail                                                    | The maintainer is asked, and nothing is marked `PASS`                                                                                         |
| A reviewer runs                                                                 | `/tasks` shows the model of the session. It is not known to show an inherited effort, so report that as unverified when nothing else shows it |
