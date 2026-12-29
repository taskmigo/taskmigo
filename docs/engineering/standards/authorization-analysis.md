---
type: Engineering Standard
title: "Authorization analysis"
description: "Evidence required before implementing and independently reviewing authorization-sensitive changes."
tags:
  - authorization
  - security
  - review
---

# Authorization analysis

Use [authorization ownership](../../architecture/integration-contracts.md#authorization-ownership) as the technical boundary, and the affected [Product Specification](../../index.md#product-specification) as business intent. This standard defines the work and evidence, not new permissions.

## When to apply

Apply before choosing a solution and again during independent SA review when a change can affect who performs an operation, sees a page or record, receives a grant or is eligible for an action. Include indirect effects: navigation, action visibility, resource selection, preselected values, pickers, search, totals, pagination, related operations, identity/Role/Group comparisons, managed definitions, scope selection, and enforcement refactors. A UI-only diff or an unchanged ACL file does not exempt the change. Pure styling or unrelated changes need no trace; state why when an SA review is required.

## Trace the decision

1. Identify the affected behavior and requirement, the actor and target, the actual operation (method and target as supported by the reviewed revision, OpenAPI operation ID where available), protected UI resource IDs, and the trusted access scope. Include the separate operations that supply options, defaults or related data.
2. Read the actual installed definitions linked from [authorization ownership](../../architecture/integration-contracts.md#authorization-ownership), including the relevant scope template and provisioning path. For each affected decision, identify the matching Request, Object, Delegation and UI Statements as applicable: code, effect, target, condition, owner and applicability. Trace direct and inherited grants through Roles and Groups, including the baseline Global Group, and applicable Instance rules. Resolve matching Allows, Denies and the no-Allow case; compare combined Roles and cross-scope selections where relevant. Do not mistake a Role name or a grant candidate for an effective decision.
3. Follow the implementation from trusted identity and scope through the ACL enforcement point to resource selection/counts, mutation or UI consumption. Inspect related code outside the diff. Identify conditions in frontend, SDK, controller, service and query code that independently change the result. Classify each as caller input, documented actor-independent domain invariant, explicitly specified server-owned resource/actor relationship rule (see authorization ownership), presentation of an authoritative result, or authorization policy. Check that an eligibility decision is owned and enforced by the server; a UI default or filter is not proof.
4. Compare expected policy, installed behavior and proposed/actual implementation. Prefer correcting the owning Statement or enforcement mechanism when access is wrong. Preserve legitimate domain invariants, explicitly specified relationship enforcement and bootstrap; do not weaken them to avoid duplication. Relationship checks must use trusted identities and the exact documented contract, with applicable ACL decisions intact. If a required policy or eligibility contract is missing, contradictory, or unavailable, report the gap and resolve it with the maintainer before claiming a complete solution. Do not add a hard-coded substitute.
5. Identify evidence that distinguishes a correct solution from a duplicate or bypassed policy: allowed and denied actors (including custom/inherited grants where relevant), resource eligibility independent of visibility, direct calls independent of UI, scope isolation, and authorized totals where relevant. Use the lowest applicable test layer; read existing integration tests using installed definitions, and use revision-matched tests, Statement playground or ACL logs when available. Distinguish static reasoning from executed results. Do not claim to know an installation's actual grants without its evidence.

## Required evidence

The coding agent records a concise Authorization Analysis in the PR Verification section, covering the affected behavior and operation/UI IDs, requirement and scope, Statement codes and conditions with grant paths, enforcement source references, any domain invariants or duplicated policy found, solution rationale and verification or missing evidence. Cite the revision and concrete file/line or section references; keep the details proportional to the affected decisions. No full policy inventory is required.

The independent SA receives only the requirement/issue, scope and exact base/head (not the author's solution or conclusions; [telemetry reports](code-review.md#telemetry-evidence) from that head are evidence and may be added), and independently produces the same evidence for the actual change. Record the verdict, findings and unchecked areas in PR Verification. A list of read documents is not a completed trace. A demonstrated policy bypass or duplicate is a finding even when the affected default tests pass. Missing necessary evidence makes the affected review INCOMPLETE; do not mark PASS or readiness until resolved. Use the severity and independence rules in [the SA role](../../../.claude/agents/sa.md) and [contribution guide](../../../CONTRIBUTING.md). QC retains functional test design and ownership.

## Review regression scenarios

Use the following probes when evaluating the agent guidance. These are review scenarios, not product QC cases or evidence of executed tests. The expected outcome is the review finding or evidence, not a requirement to change the product.

- **Duplicate object policy:** A change hides the protected System User by comparing a username in a generic People list or picker. Trace the list API and installed `administrator_hide_system_user` and `user_list_hide_self` rules, their grants and the Object query predicate. Check an Administrator, another holder of System Operator, combined Roles, and the signed-in account. A blanket literal or equivalent helper that reimplements visibility is a finding.
- **Eligibility is not visibility:** A create-Organization default suggests the signed-in person except for a literal `system` comparison. Trace the default separately from People search and the server's scoped-grant eligibility invariant (AUTHORIZATION-FR-0018/0019). Self-exclusion on the list cannot establish eligibility, and a System Operator may see a protected User whom the provisioning service refuses. Flag the client's identity-based eligibility guess; do not call the legitimate server invariant an ACL bypass or blindly remove it.
- **Role and scope shortcuts:** A protected button or service checks an Administrator Role code or treats the same code in another scope as permission. Trace effective UI/Request/Object Statements and applicable Denies, including inherited or custom grants. Flag the substitute even when default-role fixtures pass.
- **Legitimate identity and relationship handling:** A change to reserved username validation or first-install managed identity lookup uses the identity owner's canonical representation and preserves the documented invariant without giving a runtime authorization exception. Do not flag it just for mentioning a built-in identity; cite the owner and evidence. A comment author relationship explicitly defined by the product also requires tracing the Request and other applicable Statements; do not misclassify it as a fixed privileged identity or use it to justify a new policy bypass.
- **Incomplete evidence:** A reviewed diff is available but the required installed definition or grant path is not available at the reviewed revision. The reviewer must identify what is missing and return INCOMPLETE, not infer a PASS from a successful UI test or from a role label.
