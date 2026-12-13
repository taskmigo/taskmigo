---
name: product-specification-writer
description: Write, revise, review, reconcile or extend Taskmigo Product Specification and UI Specification, including business decisions and gap-tracking issues. Use for changes to docs/product or proposed product behavior; keep technical implementation out of product requirements.
---

# Product Specification writer

Own business and UI requirement quality, not delivery orchestration. Apply [taskmigo-delivery](../taskmigo-delivery/SKILL.md) and the existing approval lifecycle. Use the [canonical template](references/template.md), [product index](../../../docs/index.md#product-specification), [knowledge metadata policy](../../../docs/engineering/standards/knowledge-maintenance.md#okf-knowledge-metadata), [design system](../../../DESIGN.md) and [visual review policy](../../../docs/design/README.md). Read only the affected capabilities and relevant evidence; this is not a second lifecycle or approval authority.

## 1. Discover and reconcile

- Identify the affected capability, actors, business objective, existing stable requirements, approved decisions and current revision. Inspect authoritative implementation, tests, configuration and approved visuals only as needed to establish behavior and evidence.
- Distinguish approved intent, observed behavior, verified defects, missing UI exposure, and unresolved decisions. A server operation is not proof of a completed workspace flow. Do not silently convert implementation discrepancies into requirements.
- Preserve existing invariants, acceptance obligations and immutable IDs. Requirement identity is immutable: edit content or move the declaration without renumbering. Never reuse an ID for unrelated behavior. Remove an active requirement only with explicit maintainer approval and an appended record in the [retirement registry](../../../docs/product/retired-requirements.json), including reason, issue and optional replacement IDs. Do not change or delete previous retirement records. If a requirement changes or conflicts, identify its disposition and obtain applicable approval before construction. Prefer the existing issue and avoid duplicate tracking.
- Treat future behavior as proposed or approved intent in an issue until its implementation, specification and verification are delivered together. No unapproved migration, compatibility behavior, authorization changes or feature scope.

## 2. Author

- Apply the template and OKF metadata. Write English, organize by capability, use the canonical full capability name, BR/FR/UI/AC type and four-digit sequence from the template; retain existing references. Allocate the next number above all active and retired IDs in the same capability/type. New capability names require explicit maintainer approval and an update to the shared identity validator. Split a UI companion only when independent retrieval warrants it.
- Describe the business outcome, actor, permission, preconditions, entity relationships, state transitions, invariants, validation, errors and observable success as applicable. Describe what, not how: no endpoints, DTOs, classes, database design, algorithms, frameworks or coding instructions.
- UI requirements describe purpose, navigation, layout, displayed information, actions and their availability, semantic appearance, responsive behavior, accessibility and applicable loading, empty, denied, invalid, pending, success and failure states. Reference shared design values and approved real screenshots; do not fabricate visual evidence or claim an unreviewed screen is approved.
- Keep one owner per rule, link other capabilities, omit boilerplate and unused sections. Specify the smallest sufficient contract. Use Given/When/Then for consequential scenarios, including applicable authorization, concurrency, history, privacy, lifecycle and failure cases; use compact rules for straightforward behavior.

## 3. Self-review and refine

For every affected capability or issue, assess these five dimensions on a 0–2 scale: 0 = missing or incorrect, 1 = incomplete or ambiguous, 2 = supported and sufficient for scope. Cite concrete evidence or the requirement/scenario examined when assigning a score.

| Dimension | A score of 2 requires |
| --- | --- |
| Correctness and traceability | Approved intent preserved; source-backed current facts; stable IDs and reviewed dispositions for changed rules. |
| Business completeness | Actors, permissions, outcomes, lifecycle, validation, failure and relevant invariants are explicit without invented behavior. |
| User experience | Applicable layout, controls, states, accessibility, responsive behavior and real approved references are sufficient; non-UI scope is justified. |
| Testability | Observable acceptance covers consequential paths; no untestable claims or duplicate rules masquerading as scenarios. |
| Knowledge quality | Business-only, clear English, one owner, minimal duplication, valid metadata and resolvable references. |

Review the draft against the evidence, correct every actionable deficiency and reassess. Aim for 10/10 in the applicable scope; justify a non-UI score through scope evidence. Do not inflate a score, claim independent review, or treat a structural check as semantic verification. If an unresolved decision, missing evidence or tool limit prevents a sufficient score, report the blocker and record a focused issue where needed. Keep review evidence in the existing issue/PR or intent rather than adding a permanent score to product frontmatter. Human approval and independent review remain governed by delivery policy.

## 4. Track and validate

- Reuse or create focused issues for confirmed gaps and unresolved business decisions. Include pinned evidence, requirement IDs, classification, acceptance or decision question, scope exclusions and dependencies. Separate defects from unapproved feature proposals. Follow the [repository communication rule](../taskmigo-delivery/SKILL.md#repository-communication); record the decision itself, not the discussion platform or private deliberation.
- Update the owning specification, implementation and regression evidence in the same PR for approved product changes. For review-only work, report findings and tracking without modifying integrated requirements to imply undelivered features.
- Run existing knowledge metadata, Markdown, identifier/link and applicable product verification checks. Review direct consumers and generated-artifact impact through taskmigo-delivery. Report actual checks and outstanding limitations. No extra pipeline, release, duplicate index or parallel lifecycle.
