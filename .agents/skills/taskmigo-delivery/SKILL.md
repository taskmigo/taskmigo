---
name: taskmigo-delivery
description: Use when doing non-trivial Taskmigo engineering work, including review, research, CI repair and delivery. Use inside native AI-DLC, or together with aidlc-chat in connector-only Chat.
---

# Taskmigo delivery policy

AI-DLC owns the generic lifecycle; this skill adds repository obligations and routes to their owners. Read applicable AGENTS.md and CONTRIBUTING.md. Choose the smallest risk-appropriate upstream [profile](../../../docs/engineering/lifecycle/ai-dlc.md#choose-a-workflow). Do not duplicate native artifacts, advance gates manually or synthesize native evidence; reuse equivalent evidence for the same revision. Chat also applies [aidlc-chat](../aidlc-chat/SKILL.md).

## Read by trigger

Read every row that applies, and only those. Read the linked section fully.

| When | Read |
| --- | --- |
| Starting any non-trivial task | [Execution risk](../../../docs/engineering/lifecycle/ai-dlc.md#execution-risk), [knowledge and incidents](../../../docs/engineering/standards/knowledge-maintenance.md) |
| Design, implementation or review | [Review standards](../../../docs/engineering/standards/review.md) |
| Design crossing components or runtime boundaries, or with real trade-offs | [Design workflow](../../../docs/engineering/standards/design-workflow.md) |
| PR, bug fix or CI | [CI runbook](../../../docs/runbooks/ci/README.md) |
| Broad connector-only mutation | [Connector runbook](../../../docs/runbooks/github-connector.md) |
| Server test or Javadoc | [Server instructions](../../../server/AGENTS.md) and linked standards |
| Business behavior or UI/UX | [Product Specification](../../../docs/index.md#product-specification) |
| Authoring or changing product requirements | [product-specification-writer](../product-specification-writer/SKILL.md) |
| Creating, changing or reviewing deployed E2E tests | [e2e-test-writer](../e2e-test-writer/SKILL.md) |
| Technical component specification or breakdown | [component-specification-writer](../component-specification-writer/SKILL.md) |

## Obligations

- Take intent and acceptance criteria from the request and GitHub issue; reuse an existing issue. Link non-trivial delivery issues and PRs. Research-only work ends at the agreed deliverable.
- **Approval:** obtain explicit maintainer approval of the exact proposal before implementing new product behavior, architecture boundaries, security invariants, mandatory engineering policy or material scope changes. Material revisions reopen approval. An AI summary, label, native gate or earlier unrelated approval is not authorization. Breaking changes need explicitly authorized scope.
- Link the affected product document and stable requirement IDs at the reviewed revision. Approved requirement changes, implementation and tests share one PR; future approved work stays in issues. No separate specification release. Keep coding instructions out of product documents.
- Apply repository standards and the artifact check below even when the profile skips a stage.
- Apply [incident-driven regression prevention](../../../docs/engineering/standards/knowledge-maintenance.md#incident-driven-regression-prevention) and the [coverage check](#business-requirement-coverage-check).
- Before the final push, freeze scope and complete the direct-consumer preflight, bounded review and knowledge review. Tests prove changed invariants and important failures. Run checks sequentially.
- **Done:** required GitHub checks pass on the actual PR head and PR metadata and issue links are accurate. Failed or pending means incomplete: fix known related failures in bounded batches, or report exact evidence and next action without claiming Ready. Do not merge or deploy without explicit authorization.

## Scoped task context and implementation units

During inception, record in the existing issue, plan or native intent: outcome, reviewed revision, scope and non-goals, [risk](../../../docs/engineering/lifecycle/ai-dlc.md#execution-risk) with rationale, and verification. Add what applies: requirement IDs, source owners and direct consumers, invariants, exact approved proposal, historical incidents, generated inputs and outputs, open decisions. Link sources instead of copying. Read-only questions need no record.

Split work too broad for bounded implementation into units with outcome, owner, dependencies, risk, verification and stop conditions. Keep coupled changes together; a unit need not be a commit or PR. Resolve material decisions before dependent units run. A unit is complete only with its evidence and no open critical decision; record pending generation or integration checks. Unit completion is not Ready. At handoff keep the current unit, revision, dependencies and next action. When stuck, use [escalation](../../../docs/engineering/standards/review.md#escalation).

## Repository communication

Write issues, PRs, comments and docs as standalone professional artifacts: requirements, decisions, rationale, evidence, acceptance and verification, stated directly. Do not name AI assistants, chat platforms, prompts or private conversations as the source of a requirement or decision. Keep structured checkpoints, truthful approval provenance and human-authored records; a delegated comment is not independent human approval. Disclose material execution and verification limits.

## Business Requirement Coverage Check

Applies to every change that implements, modifies or exposes business behavior, during planning, construction and verification. Record it in the existing Testing Contract, review, plan or issue.

1. **Derive scenarios from requirements, not from the diff:** affected requirement IDs and invariants, including existing behavior the change reaches. Consider success, invalid input, business conflict, state transition, authorization, data integrity and boundary contracts. Explain material exclusions.
2. **Pick the cheapest layer that proves the whole outcome:** unit for business rules, integration for real collaborators and persistence, API for transport contracts, UI for interaction, deployed E2E for critical cross-component flows. Mocks and lower layers do not prove real boundary behavior. Do not duplicate scenarios across layers. HTTP: [business failure testing](../../../docs/engineering/server/testing.md#business-failure-and-http-contract-testing). Frontend: the check below.
3. **Review against the specification before implementation and before Ready.** Coverage percentages, unrelated green checks and unexecuted tests are not evidence. Add missing guards, or record manual evidence when automation is infeasible. A scenario without evidence blocks Ready unless the maintainer defers it with a reason, owner and follow-up issue.

## Frontend Test Boundary Check

Applies to every new, changed or migrated frontend test, including visual suites. Classify by the invariant proved, not the runner or file type. Server test layers are unchanged.

| Owner | Invariants |
| --- | --- |
| Visual | Pixel parity, rendered states, responsive layout, geometry, typography, theme, visual focus, presentation-protecting keyboard interaction |
| Component | Local interaction, control state, validation, editor commands, serialization, deterministic behavior without a deployment |
| Deployed E2E | Critical journeys, real authentication and authorization, persistence, lifecycle transitions, cross-boundary integration |

- Inspect existing coverage first. A mock cannot establish persistence, authorization or integration. Duplicate across layers only for distinct failure mechanisms or explicit justification.
- Visual scenarios carry no business-only workflows or assertions. Keep screenshot prerequisites, native stabilization, responsive, geometry and focus checks, real OAuth where the visual contract requires it, and mock-only failure states. Prefer deterministic fixtures when state and pixels are provably equivalent.
- Examples: Markdown round-trip is component; saved Ticket values are E2E; editor overflow is visual; color validation is component, persisted appearance E2E, swatch contrast visual.
- When migrating, map each removed assertion to an equal or stronger guard that runs in CI before removing it. Keep visual inventory, viewport and theme coverage, baselines, tolerance, isolation and reporting unless an approved contract change says otherwise. For performance migrations, compare capture, comparison, destination execution and CI critical path on comparable revisions.

## Generated Artifact Impact Check (mandatory)

Applies to native AI-DLC and Chat, including profiles without a planning or build stage.

1. **Plan:** list affected generated outputs, generators, CI checks and dependency order from the changed source and its consumers. REST contract changes include DTOs, validation, error contracts, response schemas, query metadata, security and OpenAPI configuration, not only routes. Check generated SDKs or indexes only where they exist; review hand-written specs, config docs and clients separately.
2. **Generate:** run the canonical generator after source changes and before the final push, upstream first. Review the diff, commit exact outputs with their owning problem commit and verify. Unchanged output needs evidence that generation ran.
3. **No local execution:** before pushing, record affected artifacts, missing capability, expected generator or CI job and next action. Use the earliest canonical CI artifact for the exact head, run and attempt. A draft push to collect it is not final verification. Never hand-edit or guess output, add redundant runs or loosen gates.
4. **Reconcile:** sync the canonical output, verify checks on the new head, and repeat if generator inputs change. Pending generation blocks Ready; check the PR box only with evidence or a justified non-applicability.

OpenAPI: [CI evidence guide](../../../docs/runbooks/ci/evidence.md) and [snapshot procedure](../../../docs/runbooks/ci/README.md#openapi-snapshot-artifact). No native hook enforces this check.

## State and evidence

Use upstream intent state or the Chat checkpoint, not a second state machine. Reference issue, specification revision, PR and evidence. Preserve approvals and audit records; never backdate them or copy logs, credentials, personal data or unrelated code. Review generated artifacts before committing. On handoff, reload scope, approval, head and evidence.
