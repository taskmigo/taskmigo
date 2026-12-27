---
name: github-issue-auditor
description: Use when reviewing open GitHub issues against a repository branch to decide which are resolved, obsolete, partially resolved, still valid or unsupported by enough evidence, including when preparing evidence-based closure comments.
---

# GitHub issue auditor

Audit open issues against the user-designated source-of-truth branch. Keep an issue open whenever a material requirement is unmet or cannot be verified. This skill guides an audit; it does not grant authority to change issue state. Make GitHub changes only when the user requests them.

## 1. Fix the audit scope

- Read repository `AGENTS.md`, applicable scoped instructions, contribution guidance and the documentation index. Follow links to the authoritative product specifications, architecture docs, implementation and tests for each issue.
- Fetch the latest designated source branch before review and record its full commit SHA. If the branch advances during the audit, either finish against the recorded commit or restart against the new one; do not mix evidence revisions.
- Retrieve every open issue with pagination. Exclude pull requests. Save a complete inventory before classifying anything.
- Read each issue's full description, acceptance criteria, comments and relevant history. Use issue and PR history to understand the reported problem and locate candidate changes, never as proof that the requirement is implemented.

## 2. Verify each issue from the source branch

Translate the issue into a list of material requirements and observable outcomes. For every item, inspect the actual implementation and the authoritative specifications on the audited commit. Follow the complete path and boundaries involved, including UI, API, authorization, persistence and failure behavior when relevant. Review matching automated tests and merged changes at that commit.

Treat source and tests as different evidence: code shows what is implemented; a test file shows what is asserted; only recorded execution results show that tests passed. A test's existence or name does not prove it covers an acceptance criterion. A merged PR is useful history, but verify its changes are present in the audited commit. Do not use open issues, proposed specifications in them, unmerged PRs, plans or assumptions as evidence of shipped behavior. Do not infer implementation from a planned redesign.

For an Epic, verify every material part of its complete scope. Child issue states are context, not a substitute for checking the Epic's acceptance criteria. For security issues, trace the relevant trust and authorization boundary and require direct regression evidence for the reported attack or failure. If that evidence is absent, keep the issue open.

Maintain an evidence table while reviewing:

| Requirement | Implementation or authoritative spec at audited SHA | Test and execution evidence | Finding |
| --- | --- | --- | --- |
| One observable requirement | Commit-pinned file and relevant symbol/section | Exact assertion; execution result if available | Met, unmet or unknown |

Use commit-pinned GitHub permalinks in closure evidence. Record uncertainty and missing evidence explicitly; do not upgrade unknown to met.

## 3. Classify exactly once

Assign exactly one classification to every inventoried issue:

| Classification | Meaning | Action |
| --- | --- | --- |
| `RESOLVED` | Every material requirement is implemented on the audited branch, with evidence that addresses the issue's acceptance criteria. | Close as completed |
| `STALE` | Actual implementation or authoritative specifications on the audited branch make the original requirement or reported problem obsolete. | Close as not planned |
| `PARTIALLY_RESOLVED` | Some material requirements are met, but at least one remains unmet. | Keep open |
| `STILL_VALID` | The reported problem or requested requirement remains relevant and is not fully implemented. | Keep open |
| `INSUFFICIENT_EVIDENCE` | Available branch evidence cannot establish whether all material requirements are met or obsolete. | Keep open |

Use `STALE` narrowly: age, inactivity, overlap with another issue, a planned redesign, or a product direction that exists only in an unmerged proposal is never enough. Use `RESOLVED` only when every material requirement is covered by branch evidence. Use `PARTIALLY_RESOLVED` only when evidence establishes that at least one requirement is met and at least one other is unmet. Use `INSUFFICIENT_EVIDENCE` when the status of a material requirement is unknown or the evidence cannot establish completion or obsolescence. Never close an issue with an unmet or unknown material requirement.

## 4. Independently verify proposed closures

Before any closure, make a second pass over that issue's description and acceptance criteria. Check each requirement against the pinned implementation/specification and tests again, and confirm that evidence is from the audited commit. Verify any linked merged PR is actually included. For security issues, verify the regression assertion exercises the reported boundary. If anything is unresolved or uncertain, change the classification to a keep-open category.

## 5. Close with evidence and reconcile

For each independently verified `RESOLVED` or `STALE` issue, post a comment before closing it. The comment must state:

- The classification and audited branch plus full commit SHA.
- Why the issue is resolved or obsolete, addressing every material requirement and acceptance criterion.
- Commit-pinned GitHub permalinks to relevant source, specifications and tests.
- Relevant merged PR references, when they help explain the change.
- Test execution results only when actually available; never claim a test passed without results.

Close `RESOLVED` as `completed` and `STALE` as `not_planned`. Keep the remaining classifications open. Then retrieve the open issue inventory again and verify every intended closure is closed, every keep-open issue remains open, and the counts reconcile exactly with the original inventory. Report failed mutations, unavailable evidence and other limits; do not claim a complete audit if pagination or reconciliation failed.

## 6. Report the audit

Report the audited branch and SHA, total issues discovered and reviewed, counts for all five classifications, and every issue's classification, concise rationale, evidence and final state. Reconcile the classification totals to the inventory. List blockers, verification limits and GitHub operation failures. Keep proposals and findings distinct from facts established on the audited branch.
