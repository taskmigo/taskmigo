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
- Consult the authoritative specification for product/system behavior. Record its revision and use the PR template's specific release-tag link.
- Obtain explicit maintainer approval of the exact proposed behavior/design before implementing new product behavior, architecture boundaries, security invariants, mandatory engineering policy or material scope changes. Reopen approval for material revisions. Neither an AI summary, a label, a native gate, nor an earlier unrelated approval is authorization. Breaking changes are permitted only within explicitly authorized scope.
- Apply the scoped repository standards and mandatory generated artifact check even when the upstream profile skips a stage. Reuse native review/test evidence for matching acceptance criteria and revision; perform only uncovered repository checks.
- Apply [incident-driven regression prevention](../../../docs/engineering/standards/knowledge-maintenance.md#incident-driven-regression-prevention) during discovery, construction and verification. Identify relevant historical failures by mechanism and invariant; record concrete scenarios, executable guards and CI routing or specific manual evidence. Unverified applicable scenarios block Ready unless explicitly deferred by the maintainer with a reason, owner and follow-up issue. Preserve existing guards or obtain approval for material invariant changes.
- Before final push, freeze scope and complete direct-consumer preflight, bounded review and knowledge review. Tests must prove changed invariants and important failure cases. Run applicable checks sequentially.
- Verify required GitHub checks on the actual PR head and keep PR metadata and issue links accurate. Failed or pending checks mean incomplete; act on all known related failures in bounded batches. If no actionable work remains or a tool limitation blocks verification, report exact evidence and next action; do not claim Ready. Do not merge/deploy without explicit authorization.

## Generated Artifact Impact Check (mandatory)

This repository-specific check applies to native AI-DLC and Chat, including profiles that omit a separate planning or build stage. Use the existing native stage evidence when it covers the same inputs and outputs; do not add a second native stage or state machine.

1. **Identify impact during planning.** Inspect the actual changed source and its direct consumers, tracked generated outputs, canonical generators and existing CI verification. Record applicable artifact paths, generation/check commands and dependency order in the existing plan or issue. REST contract changes include DTOs, validation, error contracts, response schemas, query metadata, security and OpenAPI configuration, not only route changes. Check generated SDKs or source indexes when they actually exist and consume the changed inputs; review authored specifications, configuration documentation and hand-written clients separately.
2. **Generate during Construction.** With a working local environment, run the repository's canonical generator after source changes and before the final implementation push. Regenerate downstream outputs from the updated upstream artifact in dependency order. Inspect the resulting diff for intended changes, include exact generated files with their owning problem commit, and run the relevant verification. An unchanged output is acceptable only with actual generation/check evidence.
3. **Handle unavailable local execution explicitly.** In Chat or connector-only work, record the affected artifacts, missing execution capability, expected generator/CI job and next action before pushing. Use the existing CI generation path and earliest actionable canonical artifact for the exact head, run and attempt. If remote generation needs a draft implementation push, identify it as evidence collection, not a final verification cycle. Fix build blockers and batch all known repairs; do not hand-edit generated output, recreate it from guesses, add redundant runs, or loosen CI gates. Follow the artifact-specific procedure in the CI runbook and GitHub mutation budgets.
4. **Reconcile and verify.** Inspect the canonical output, synchronize it with the owning change, and verify required checks on the resulting head. Reopen the impact check when generator inputs change or the evidence no longer matches the revision. Mark the PR checklist complete only when every applicable output is synchronized and relevant verification is supported by evidence, or the actual impact analysis establishes that generation is not applicable. Record pending generation in the existing issue/intent and Chat checkpoint next action; it blocks Ready even if other tests pass.

For the current OpenAPI snapshot and connector-only recovery commands, use the [CI evidence guide](../../../docs/runbooks/ci/evidence.md) and the [OpenAPI snapshot procedure](../../../docs/runbooks/ci/README.md#openapi-snapshot-artifact). The check is a mandatory delivery obligation, not a claim that a native hook enforces agent compliance.

## State and evidence

Use upstream intent state in native harnesses or the Chat checkpoint contract, not a second native state machine. Reference issue, specification revision, PR and verification evidence. Preserve human-authored approvals and native audit records; never backdate, copy full logs/discussions, credentials, personal data or unrelated code. Review generated artifacts before committing/sharing. On handoff, reload scope, approval, current head and actual evidence. If native execution is unavailable, use the Chat adapter and disclose that native hooks and gates did not execute.
