---
name: taskmigo-delivery
description: Apply Taskmigo repository policy inside AI-DLC for non-trivial engineering work, including review, research, CI repair and delivery. Use native AI-DLC when running; use aidlc-chat in connector-only Chat.
---

# Taskmigo delivery policy

AI-DLC owns the generic lifecycle. This bridge routes repository-specific obligations; it is not another workflow engine. Read applicable AGENTS.md and CONTRIBUTING.md, and the [AI-DLC guide](../../../docs/engineering/lifecycle/ai-dlc.md). Choose the smallest risk-appropriate upstream profile. Native directives own generic lifecycle sequencing, plans, approvals, independent reviews, testing and build/pipeline stages; reuse equivalent evidence for the same revision. Do not duplicate native artifacts, manually advance gates, or synthesize native evidence. Chat uses [aidlc-chat](../aidlc-chat/SKILL.md) and the same repository obligations.

## Required repository obligations

| When | Read and apply |
| --- | --- |
| Discovery and handoff | [Knowledge maintenance](../../../docs/engineering/standards/knowledge-maintenance.md): discover evidence-backed guides; review useful discoveries and mistakes before delivery. |
| Design, implementation or review | [Review standards](../../../docs/engineering/standards/review.md): prove semantic boundaries, compare credible alternatives, freeze scope, minimize coherently, scan direct consumers, and cover gaps in native review. |
| GitHub PRs, defects or CI | [CI runbook](../../../docs/runbooks/ci/README.md): current-head evidence, latest-base reproduction, exact artifact repair, bounded work, problem-scoped commits and PR metadata. |
| Broad connector-only mutations | [Connector runbook](../../../docs/runbooks/github-connector.md): atomic tree writes, leases, mutation budgets and manifest verification. |
| Server testing or Javadoc | [Server instructions](../../../server/AGENTS.md) and linked standards/templates. |

- Establish intent and acceptance criteria from the user's request and GitHub issue; reuse an existing issue. Link non-trivial delivery issues and PRs. Research-only work ends at the agreed deliverable.
- Consult the [Product Specification](../../../docs/index.md#product-specification) for business behavior and UI/UX. Link the affected local document and stable requirement IDs at the reviewed base or PR revision. Read and apply [product-specification-writer](../product-specification-writer/SKILL.md) when authoring, changing, reviewing or reconciling product requirements, including new business decisions and specification gap tracking. Approved requirement changes, implementation and tests belong in the same PR; future approved work remains in issues until integrated. No independent specification release is required. Use engineering owners, code and generated contracts for technical constraints. Do not add coding instructions to product documents.
- Read and apply [e2e-test-writer](../e2e-test-writer/SKILL.md) when creating, modifying or reviewing deployed E2E tests. Apply its Feature grouping, functional BDD and requirement traceability rules; retain native Playwright and the public SDK boundary.
- Read and apply [component-specification-writer](../component-specification-writer/SKILL.md) when proposing, authoring or reviewing technical component specifications and visual-first component breakdowns. Retain useful non-derivable decisions in the owning engineering documentation, not the Product Specification.
- Obtain explicit maintainer approval of the exact proposed behavior/design before implementing new product behavior, architecture boundaries, security invariants, mandatory engineering policy or material scope changes. Reopen approval for material revisions. Neither an AI summary, a label, a native gate, nor an earlier unrelated approval is authorization. Breaking changes are permitted only within explicitly authorized scope.
- Apply the scoped repository standards and mandatory generated artifact check even when the upstream profile skips a stage. Reuse native review/test evidence for matching acceptance criteria and revision; perform only uncovered repository checks.
- Apply [incident-driven regression prevention](../../../docs/engineering/standards/knowledge-maintenance.md#incident-driven-regression-prevention) during discovery, construction and verification. Identify relevant historical failures by mechanism and invariant; record concrete scenarios, executable guards and CI routing or specific manual evidence. Unverified applicable scenarios block Ready unless explicitly deferred by the maintainer with a reason, owner and follow-up issue. Preserve existing guards or obtain approval for material invariant changes.
- Apply the [Business Requirement Coverage Check](#business-requirement-coverage-check) for affected business behavior, including existing invariants exercised by a new workflow.
- Before final push, freeze scope and complete direct-consumer preflight, bounded review and knowledge review. Tests must prove changed invariants and important failure cases. Run applicable checks sequentially.
- Verify required GitHub checks on the actual PR head and keep PR metadata and issue links accurate. Failed or pending checks mean incomplete; act on all known related failures in bounded batches. If no actionable work remains or a tool limitation blocks verification, report exact evidence and next action; do not claim Ready. Do not merge/deploy without explicit authorization.

## Scoped task context and implementation units

During inception, use the [execution risk classification](../../../docs/engineering/lifecycle/ai-dlc.md#execution-risk)
and assemble a concise Task Context Pack within the existing issue, approved plan or native intent. Reuse matching
native artifacts and link canonical sources rather than duplicating content. Read-only questions need no separate
pack or issue. Apply [progressive retrieval](../../../docs/engineering/standards/knowledge-maintenance.md#progressive-context-retrieval).

Record the outcome, reviewed revision, scope and non-goals, risk and rationale, and verification needed. Include
applicable requirement IDs, source owners and direct consumers, architecture invariants, exact approved proposal,
historical incidents, generated artifact inputs/outputs and unresolved decisions. Omit inapplicable detail; do not
omit mandatory discovery or verification. Keep references current when the scope or execution revision changes.

When a task is too broad for bounded implementation, decompose its existing plan into units with an outcome, owner,
dependencies, execution risk, verification and stop conditions. Reuse native units when available. Keep coupled
changes together where required for correctness and follow the existing problem-scoped commit policy; a unit need
not be a commit or PR. Resolve and approve material decisions before dependent units execute.

A unit is complete only when its outcome and applicable evidence are established and no unresolved critical decision
remains. Record pending canonical generation or integrated verification explicitly; unit completion is not Ready.
At handoff, retain the current unit, revision, dependencies and next action in the existing plan or intent. Use the
[escalation protocol](../../../docs/engineering/standards/review.md#escalation) when execution cannot safely continue.

## Repository communication

Write GitHub issues, pull requests, comments and documentation as standalone professional repository artifacts. State requirements, decisions, rationale, evidence, acceptance and verification directly. Do not mention AI assistants, conversation platforms, private discussions, prompts or conversation history as the source of a requirement or decision. Preserve required structured checkpoints, truthful approval provenance and human-authored records; do not claim a delegated comment is independent human approval. Disclose material execution and verification limitations without unnecessary platform narration.

## Business Requirement Coverage Check

Apply during planning, construction and verification for every change that implements, modifies or exposes business behavior. Reuse the native Testing Contract, Review and existing plan or issue; do not introduce a separate stage or mandatory matrix file.

1. **Derive scenarios from requirements, not from the implementation diff.** Identify affected stable requirement IDs and invariants, including existing behavior reached by the change. Consider successful outcomes, invalid inputs, business conflicts, state transitions, authorization, data integrity and observable boundary contracts. Record only applicable scenarios and explain material exclusions.
2. **Select the owning test boundary.** Apply the [Frontend Test Boundary Check](#frontend-test-boundary-check) for frontend scenarios. Map each scenario to an existing or planned executable test at the least expensive layer that can prove the full expected outcome. Unit tests establish business rules; integration tests establish real collaborator and persistence behavior; API tests establish transport contracts; UI tests establish interactions; deployed E2E covers critical cross-component flows. Use [server testing standards](../../../docs/engineering/server/testing.md#business-failure-and-http-contract-testing) for HTTP-specific requirements. A lower-layer assertion or a mocked response does not establish real boundary behavior. Do not duplicate every scenario across every layer.
3. **Review coverage before implementation and again before Ready.** Challenge the scenario selection against the specification independently of the code diff. Reconcile requirement, scenario, test and current-revision execution evidence in existing delivery artifacts. Code coverage percentages, green unrelated checks and unexecuted tests are not evidence of business coverage. Add missing guards; when automation is infeasible, record concrete manual evidence. Any applicable scenario without evidence blocks Ready unless explicitly deferred by the maintainer with a reason, owner and follow-up issue.

## Frontend Test Boundary Check

Apply during planning, construction and review of every new, changed or migrated frontend test, including visual suites. Classify by the invariant being proved, not by the runner, file extension or whether a browser is used. Preserve existing server unit, integration, API and specialized performance/security verification.

| Owner | Invariants |
| --- | --- |
| Visual testing | Pixel parity, rendered states, responsive layout, geometry, typography, theme, visual focus and keyboard interactions that protect presentation. |
| Component testing | Local interactions, control state, validation, editor commands, serialization and deterministic behavior independent of a real deployment. |
| Deployed E2E | Critical business journeys, real authentication/authorization, persistence, lifecycle transitions and integration across deployed boundaries. |

- Inspect existing coverage first. Choose the least expensive boundary that proves the complete invariant; a mock cannot establish real persistence, authorization or integration. Do not duplicate a scenario across layers without distinct failure mechanisms or explicit justification.
- Visual scenarios must not contain business-only workflows or assertions merely because the browser is already open. Retain screenshot prerequisites, native stabilization, responsive/geometry/focus checks, real OAuth where required by the visual contract, and mock-specific failure states that cannot be equivalently exercised elsewhere. Prefer deterministic fixture setup when equivalent state and exact pixels can be demonstrated.
- For example, editor block duplication and Markdown round-trip serialization belong to component tests; saving a Ticket and verifying persisted values belongs to deployed E2E; editor overflow and selection-menu placement belong to visual tests. Color conversion and validation belong to component tests, persisted appearance to deployed E2E, and swatch geometry and theme contrast to visual tests.
- When migrating coverage, map each removed assertion or workflow to an existing or new executable guard proving an equivalent or stronger outcome. Verify the destination runs in the appropriate CI route. Do not remove the source guard before establishing replacement coverage. Preserve visual inventory, viewport/theme coverage, baseline, tolerance, isolation and reporting unless an explicit approved contract change requires otherwise.
- Review the chosen owner and remaining cross-layer assertions before Ready using existing delivery evidence; reject unjustified duplication and missing coverage. For performance-driven migration, compare capture, comparison, destination execution and overall CI critical path on comparable revisions and environments. Moving cost between jobs is not sufficient evidence of improvement.

## Generated Artifact Impact Check (mandatory)

This repository-specific check applies to native AI-DLC and Chat, including profiles that omit a separate planning or build stage. Use the existing native stage evidence when it covers the same inputs and outputs; do not add a second native stage or state machine.

1. **Identify impact during planning.** Inspect the actual changed source and its direct consumers, tracked generated outputs, canonical generators and existing CI verification. Record applicable artifact paths, generation/check commands and dependency order in the existing plan or issue. REST contract changes include DTOs, validation, error contracts, response schemas, query metadata, security and OpenAPI configuration, not only route changes. Check generated SDKs or source indexes when they actually exist and consume the changed inputs; review authored specifications, configuration documentation and hand-written clients separately.
2. **Generate during Construction.** With a working local environment, run the repository's canonical generator after source changes and before the final implementation push. Regenerate downstream outputs from the updated upstream artifact in dependency order. Inspect the resulting diff for intended changes, include exact generated files with their owning problem commit, and run the relevant verification. An unchanged output is acceptable only with actual generation/check evidence.
3. **Handle unavailable local execution explicitly.** In Chat or connector-only work, record the affected artifacts, missing execution capability, expected generator/CI job and next action before pushing. Use the existing CI generation path and earliest actionable canonical artifact for the exact head, run and attempt. If remote generation needs a draft implementation push, identify it as evidence collection, not a final verification cycle. Fix build blockers and batch all known repairs; do not hand-edit generated output, recreate it from guesses, add redundant runs, or loosen CI gates. Follow the artifact-specific procedure in the CI runbook and GitHub mutation budgets.
4. **Reconcile and verify.** Inspect the canonical output, synchronize it with the owning change, and verify required checks on the resulting head. Reopen the impact check when generator inputs change or the evidence no longer matches the revision. Mark the PR checklist complete only when every applicable output is synchronized and relevant verification is supported by evidence, or the actual impact analysis establishes that generation is not applicable. Record pending generation in the existing issue/intent and Chat checkpoint next action; it blocks Ready even if other tests pass.

For the current OpenAPI snapshot and connector-only recovery commands, use the [CI evidence guide](../../../docs/runbooks/ci/evidence.md) and the [OpenAPI snapshot procedure](../../../docs/runbooks/ci/README.md#openapi-snapshot-artifact). The check is a mandatory delivery obligation, not a claim that a native hook enforces agent compliance.

## State and evidence

Use upstream intent state in native harnesses or the Chat checkpoint contract, not a second native state machine. Reference issue, specification revision, PR and verification evidence. Preserve human-authored approvals and native audit records; never backdate, copy full logs/discussions, credentials, personal data or unrelated code. Review generated artifacts before committing/sharing. On handoff, reload scope, approval, current head and actual evidence. If native execution is unavailable, use the Chat adapter and disclose that native hooks and gates did not execute.
