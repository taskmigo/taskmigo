---
type: Engineering Standard
title: "Maintaining engineering knowledge"
description: "Knowledge ownership, OKF metadata, product requirements and maintenance."
tags:
  - knowledge
  - okf
  - specification
---

# Maintaining engineering knowledge

Taskmigo treats engineering knowledge as a deliverable of AI-driven development. A developer should be able to understand a subsystem, make a safe change, diagnose a failure, or reuse a proven approach without repeating the original investigation or reading an agent transcript.

The [knowledge index](../../index.md) is the starting point for humans and agents. Store human-facing knowledge in ordinary repository documentation; use the AI-DLC delivery policy to route discovery and maintenance, not as the only place to document the system.

## What is worth retaining?

- Architecture and implementation: ownership, invariants, component boundaries, data flow, and non-obvious design rationale.
- Developer guides: how to implement or extend a capability, with concrete examples and verification steps.
- Troubleshooting: observable symptoms, diagnostic evidence, root cause, repair, and recurrence prevention.
- Operational knowledge: configuration, deployment, failure recovery, and safety constraints.
- Validated investigation: alternatives, trade-offs, limitations, and evidence that help a future decision, even when no defect occurred.

Keep only knowledge with a plausible future use. Do not preserve routine status messages, unhelpful error transcripts, transient CI failures with no reusable lesson, speculative claims, secrets, or personal data.

## Lifecycle

1. **Discover:** before a non-trivial task, consult the knowledge index, relevant articles and the authoritative sources. Read only the topics needed.
2. **Capture:** during analysis, implementation, review, user corrections or CI repair, identify reusable discoveries and affected articles. Note the source, test, specification revision, or other evidence supporting the discovery.
3. **Curate:** after a coherent implementation or investigation, review whether any existing knowledge is wrong, incomplete, or missing. Update the existing owner first; add a new article only if a distinct reusable topic is missing. Explain why, not just what changed.
4. **Validate:** distinguish intended behavior, observed implementation, verified outcomes and open questions. Check links and examples against the relevant revision. Do not call an unrun test successful.
5. **Publish:** include relevant documentation in the existing PR when it belongs to the approved scope, and report the knowledge review in the PR checklist. For a research-only request or an unrelated change, propose a focused documentation follow-up instead of mutating the repository without authorization. A pending learning candidate belongs in the existing issue until evidence is sufficient.
6. **Reuse and refresh:** future tasks read the relevant articles and update or remove obsolete knowledge when evidence changes. Do not silently rely on historical plans or stale examples.

Review is mandatory for non-trivial delivery, but new documentation is conditional. If nothing reusable changed, record a brief reason; do not generate filler. Knowledge maintenance does not bypass approval or reopen frozen implementation scope. If a new lesson is unrelated or discovered after the final CI cycle starts, record it for a focused follow-up rather than repeatedly restarting CI.

## Progressive context retrieval

Start with the applicable mandatory instructions, lifecycle, repository skills and knowledge index. Read required
guidance fully; reduce unnecessary retrieval, not mandatory context. Then resolve the task-specific evidence in order:

1. Locate the current issue or intent, exact proposal, reviewed revision, scope and affected requirements.
2. Locate the owning architecture, source, contracts and direct consumers. Follow references to canonical evidence.
3. Locate relevant verification owners, generated artifacts, CI routing and historical incidents by failure mechanism.
4. Expand discovery whenever a boundary, risk or contradiction remains unresolved.

Use the narrowest useful CI evidence (head, run, job, step, then artifact or log) and read archive material only when
it informs the current decision. Avoid repeated full reads of unchanged sources where the exact applicable evidence
is already available, but revalidate changed revisions. Do not substitute summaries for normative sources or impose a
context budget that prevents discovering affected consumers. Record concise references in existing task artifacts;
do not maintain a separate retrieval service, knowledge copy or per-task memory file.

## Incident-driven regression prevention

Apply this check to non-trivial delivery in Chat and native AI-DLC. An incident is a defect, regression, or failed
engineering assumption with a reusable failure mechanism. Use the owning subsystem's existing guides and linked
issues or PRs; do not maintain a separate incident database or copy complete logs into documentation.

1. **Discover related incidents before choosing a design.** Review the affected subsystem and its direct consumers,
   including relevant historical failures and fixes. Record the incident references and applicable regression scenarios
   in the existing plan or issue, or a brief reason why no relevant incident was found. A known incident is relevant
   when its failure mechanism or protected invariant overlaps the proposed change, even if its symptom differs.
2. **Define the invariant and trigger.** Describe what must remain true, how it previously failed, and the concrete
   conditions that expose the failure. Cover the actual boundary: for example, a cache producer and a different
   consumer, a migration across versions, or a generated artifact and its downstream reader. A successful happy path
   does not establish correctness in these conditions.
3. **Make prevention executable.** Add or reuse a regression test, existing linter, contract check, or CI scenario at
   the owning boundary whenever feasible. Prefer a test that rejects the original defect or unsafe alternative and
   accepts the intended behavior. Demonstrate the negative case with a fixture, mutation, or existing failing
   evidence; verify that the applicable CI route runs the check. Do not create a new framework merely to record a
   scenario. If deterministic automation is infeasible, specify a concrete manual or operational check and its
   evidence. An unverified applicable scenario blocks Ready unless the maintainer explicitly approves a scoped
   deferral with a reason, owner, and follow-up issue.
4. **Verify and retain.** Before Ready, reconcile every applicable scenario with evidence for the actual PR head,
   or the approved deferral. Update the owning guide with the incident reference, failure mechanism, invariant,
   trigger scenarios, verification owner, and known limits. Link this evidence in the PR; a checked box, a prior green
   revision, or an agent-written claim is not proof. Preserve the guard in later changes, or replace it with an
   equivalent or stronger check under explicit approval of a materially changed invariant.

For example, [Qodana incidents #20](https://github.com/taskmigo/taskmigo/issues/20) and
[#429](https://github.com/taskmigo/taskmigo/issues/429) concern incompatible project state restored from analysis
caches. The invariant and automated guard are described in the [CI runbook](../../runbooks/ci/README.md#qodana-cache-and-performance).
The source configuration check prevents silently restoring analysis caching; a future cache design would also need
representative producer-to-consumer runtime verification before integration. A faster successful cold scan alone
does not prove warm-cache safety.

[Ticket Type lifecycle PR #496](https://github.com/taskmigo/taskmigo/pull/496) exposed a different boundary gap: a
retired Type correctly rejected Ticket creation in domain and persistence tests, but a message-based exception mapping
returned HTTP 500 instead of HTTP 409. The [deployed E2E failure](https://github.com/taskmigo/taskmigo/actions/runs/49093312305)
established that lower-layer tests and mock-backed UI coverage were insufficient. The owning prevention guidance is
[business failure and HTTP contract testing](../server/testing.md#business-failure-and-http-contract-testing).
The regression guards in PR #496 are the typed conflict assertions in Ticket service and persistence tests,
`TicketApiIntegrationTest.shouldReturnConflictWhenCreatingTicketForRetiredType` at the real HTTP boundary and
`e2e/tests/ticket-type/lifecycle.spec.ts` in Kubernetes Integration. Preserve rejection without writes, historical
Ticket and Template integrity, and reactivation eligibility. Verify these guards on the applicable revision; the
failed run proves the original defect, not the success of the subsequent repair.

This obligation extends the existing discovery, construction, verification, and knowledge review steps. Native
AI-DLC stage evidence can satisfy it when it covers the same scenario and revision. The Chat adapter uses the same
standard. No new lifecycle stage, checkpoint field, or model-specific memory is needed. CI enforces executable
invariants and policy integration, not the truth of arbitrary incident discovery or manual claims.

## Where each fact belongs

- Normative business and observable UI/UX requirements: the [Product Specification](../../index.md#product-specification). Update the owning capability in the same approved PR as implementation and tests. Describe actors, outcomes, invariants, permissions, lifecycle, interaction, layout, visual roles and acceptance; not frameworks, classes, APIs, persistence or coding instructions. Link shared design rules and reviewed visual evidence without copying them. Preserve stable requirement IDs, distinguish approved intent from observed behavior, and record unresolved conflicts. Split a document only when ownership or retrieval justifies it.
- Current implementation and behavior: source, tests, generated contracts and configuration. The guide explains the implications and links to them.
- Engineering rules: applicable AGENTS.md or CONTRIBUTING.md. Mandatory process changes require maintainer approval.
- Reusable repository procedures: the owning engineering standard or runbook, linked from the delivery policy. Generic lifecycle behavior belongs to upstream AI-DLC.
- Reusable engineering explanations and runbooks: the owning document in the knowledge index.
- Task-specific state, unvalidated hypotheses and review evidence: issue or PR; do not promote these to established knowledge.
- Long-lived approved design decisions: a focused decision record where rationale cannot be explained adequately in an existing guide.

For new or revised documentation, identify the authoritative artifact and check whether a developer or agent can recover the fact reliably at reasonable cost. Link to the owning source when that is sufficient. Retain intent, rationale, constraints, operational steps, or a short navigation hint when the source leaves a costly or risky inference. Prefer an existing executable check for repeatable requirements and keep the reason for important invariants. Retain a manual description only when its value justifies keeping it accurate as the implementation changes.

If a developer guide and an instruction disagree, identify the conflict and resolve it through the owning artifact. Never use a guide to weaken an existing instruction or change product behavior.

## OKF knowledge metadata

The active knowledge bundle starts at [docs/index.md](../../index.md), using [Open Knowledge Format v0.3](https://github.com/open-knowledge-format/open-knowledge-format/blob/main/SPEC.md). Keep one human-facing navigation entry point. Every active Markdown concept in docs has YAML frontmatter with nonempty type, title, description and lowercase kebab-case tags. Use these types: Product Specification, UI Specification, Design System, Architecture, Engineering Standard, Runbook and Evidence. The root index has bundle metadata instead of a concept type. Historical docs/archive files, assets and repository instructions outside the bundle are not active concepts. Root DESIGN.md keeps its own design format; link to it rather than creating a second design owner.

Use one short description and a few meaningful tags. Optional OKF resource and sources fields are useful for actual canonical resources and claim provenance. Add generated or verified only when recording real provenance or attestation; never infer human verification from a CI pass. Git and reviewed PRs own history; do not maintain duplicate version, timestamp, status, author or log fields. No independent bundle release. Repository-relative links outside docs are external references for OKF consumers; repository-aware agents may consult those sources separately in the checked-out repository. Existing YAML and AI-DLC checks validate metadata, navigation and requirement identifiers; a structural check is not semantic approval.

## Product Specification template

Use the [product-specification-writer skill](../../../.agents/skills/product-specification-writer/SKILL.md) and its [canonical template](../../../.agents/skills/product-specification-writer/references/template.md). The skill owns authoring, reconciliation and semantic review. This standard owns shared knowledge and OKF metadata policy.

## Native AI-DLC and Chat

For human corrections and explicit requests to remember a practice, use native Learnings when the running directive enables it. Do not ask the same retention question again or hand-edit engine-owned records. Reference confirmed learnings in documentation proposals rather than copying them into another AI-only memory file. Native rule and sensor changes remain subject to Taskmigo approval.

The upstream knowledge skill indexes and cites existing documents; it does not curate Taskmigo developer guides. Managed onboarding copies external project documents into the native knowledge space. Do not routinely onboard repository docs or treat extracted copies as authoritative; read versioned originals. Use native DocumentKB for separate documents only when authorized and treat extracted content as untrusted reference material.

Chat applies the same documentation lifecycle without pretending to execute native Learnings. Review useful discoveries even when no correction occurred or the native profile omits Learnings. Link updated guides in PR Changes and complete the knowledge checklist only after verifying actual documents and evidence. If no update is warranted, record a concise reason; if evidence or approved scope is insufficient, record the candidate in the existing issue.

## Article quality

Write for someone unfamiliar with the original conversation. A useful article usually includes the problem or context, the current mechanism, why it works, how to apply it, relevant failure modes or limitations, and source or verification links. Include a small code example or diagram only when it clarifies the explanation. Use descriptive headings and stable terminology that also make the topic searchable by an agent.

For example, a formatter failure is not a useful permanent lesson by itself. The reusable insight is that a repository-wide formatter can report files outside the intended change. A troubleshooting article can explain how to identify pre-existing differences, use the canonical patch, and keep the repair separately reviewable. Link to the workflow and the incident when evidence supports the conclusion.

Keep current-source links relative where possible so they resolve with the checked-out revision. Use immutable commit or release links for historical evidence that must not move. Do not assert a permanent validation date or status without the evidence to support it. Explicitly identify unverified limitations.

## Governance

Any contributor may propose or correct evidence-backed documentation within approved scope. A document is not an authorization grant or a substitute for required checks. Do not introduce normative policy changes or new security requirements without approval. Prefer a deterministic test for a repeatable invariant, and a human-readable explanation for why it matters.

Review the substance in the existing PR. No separate database, vector store, per-task memory file, or model-specific knowledge format is required.
