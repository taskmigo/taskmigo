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

Knowledge is part of delivery: a reader should be able to change, diagnose or reuse without repeating the investigation or reading a transcript. Start at the [knowledge index](../../index.md) and keep human-readable knowledge in the repository.

## Lifecycle

Knowledge review is mandatory for non-trivial delivery; new documentation is not.

1. **Discover:** read only the relevant topics before the task.
2. **Capture:** note reusable discoveries, mistakes, affected articles and their evidence.
3. **Curate:** fix or extend the existing owner; add an article only for a missing reusable topic. Explain why, not only what.
4. **Validate:** separate intended, observed, verified and open. Never call an unrun test successful.
5. **Publish:** include in the existing PR when in approved scope and complete the PR checklist; otherwise propose a follow-up. Pending candidates stay in the issue. No change: record a short reason.

Do not reopen frozen scope or restart CI for an unrelated or late lesson; record a follow-up. Keep architecture and rationale, developer guidance, troubleshooting, operations and validated investigations. Drop status noise, transient failures without lessons, speculation, secrets and personal data.

## Progressive context retrieval

Start with mandatory instructions, lifecycle, skills and index, and read required sections fully. Then:

1. Current issue or intent, exact proposal, reviewed revision, scope, requirements.
2. Owning architecture, source, contracts, direct consumers.
3. Verification owners, generated artifacts, CI routing, incidents by failure mechanism.
4. Expand while a boundary, risk or contradiction is open.

Use narrow CI evidence (head, run, job, step, then log) and archives only when they inform the decision. Do not reread unchanged sources, but revalidate changed revisions. Summaries do not replace normative sources, and no context budget justifies missing an affected consumer. No separate memory files or copies.

## Incident-driven regression prevention

Applies to non-trivial delivery in Chat and native AI-DLC. An incident is a defect, regression or failed assumption with a reusable mechanism.

1. **Discover** before designing: incidents whose mechanism or invariant overlaps the change. Record them with their scenarios in the plan or issue, or why none apply.
2. **Define** the invariant and trigger at the real boundary (cache producer and another consumer, cross-version migration, artifact and reader). A happy path proves nothing here.
3. **Make it executable:** reuse or add a test, linter, contract or CI scenario; show it rejects the unsafe case and that CI runs it. Otherwise specify a manual check and its evidence.
4. **Verify and retain:** before Ready, each scenario has evidence on the PR head or a maintainer-approved deferral with reason, owner and follow-up issue. Record incident, mechanism, invariant, trigger, owner and limits in the owning guide, and link it in the PR. A checkbox, old green run or agent claim is not proof. Replace a guard only with an equal or stronger one under approval.

Reference cases: analysis-cache restores ([#20](https://github.com/taskmigo/taskmigo/issues/20), [#429](https://github.com/taskmigo/taskmigo/issues/429); guard in [Qodana guidance](../../runbooks/ci/README.md#qodana-cache-and-performance); a fast cold scan does not prove warm-cache safety), and a retired Ticket Type conflict returning 500 instead of 409 that lower-layer and mocked tests missed ([#496](https://github.com/taskmigo/taskmigo/pull/496); guards: Ticket service and persistence conflict assertions, `TicketApiIntegrationTest.shouldReturnConflictWhenCreatingTicketForRetiredType` and `e2e/tests/ticket-type/lifecycle.spec.ts`; keep rejection without writes, historical Ticket and Template integrity and reactivation; see [HTTP contract testing](../server/testing.md#business-failure-and-http-contract-testing)).

Native stage evidence for the same scenario and revision satisfies this; it adds no stage or checkpoint field. Keep no separate incident database and copy no logs. CI cannot prove discovery or manual claims.

## Where each fact belongs

| Fact                                       | Owner                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Business and observable UI/UX requirements | [Product Specification](../../index.md#product-specification), same approved PR as code and tests; actors, outcomes, invariants, permissions, lifecycle, interaction, layout, visual roles, acceptance; link design rules and visual evidence; no frameworks, APIs or persistence; stable IDs; separate approved intent from observed behavior and record conflicts |
| Current behavior                           | Source, tests, generated contracts, config; guides explain and link                                                                                                                                                                                                                                                                                                 |
| Engineering rules                          | AGENTS.md or CONTRIBUTING.md; mandatory process changes need maintainer approval                                                                                                                                                                                                                                                                                    |
| Procedures                                 | Owning standard or runbook, linked from the delivery policy; generic lifecycle is upstream                                                                                                                                                                                                                                                                          |
| Task state, hypotheses, review evidence    | Issue or PR                                                                                                                                                                                                                                                                                                                                                         |
| Long-lived design decisions                | Focused decision record when a guide cannot explain it                                                                                                                                                                                                                                                                                                              |

Before writing, check the authoritative source: link to it if it recovers the fact cheaply and reliably. Write down only intent, rationale, constraints, operations or navigation that would otherwise be costly or risky to infer. Prefer an executable check. Resolve guide/instruction conflicts in the owner; a guide never weakens an instruction, changes product behavior or grants authority.

## OKF knowledge metadata

The active bundle starts at [docs/index.md](../../index.md) ([Open Knowledge Format v0.3](https://github.com/open-knowledge-format/open-knowledge-format/blob/main/SPEC.md)), with one navigation entry point. Every active docs concept has frontmatter `type`, `title`, `description` and lowercase kebab-case `tags`. Types: Product Specification, UI Specification, Design System, Architecture, Engineering Standard, Runbook, Evidence. The root index carries bundle metadata only. `docs/archive`, assets and instructions outside the bundle are not concepts; root DESIGN.md keeps its own format.

Keep descriptions short. Use `resource` and `sources` only for real provenance; add `generated` or `verified` only with real attestation, never from a CI pass. No version, date, status, author or log fields. Links outside docs are external to OKF consumers. CI validates structure, not meaning.

## Product Specification template

Use [product-specification-writer](../../../.agents/skills/product-specification-writer/SKILL.md) and its [template](../../../.agents/skills/product-specification-writer/references/template.md).

## Native AI-DLC and Chat

Use native Learnings when the directive enables it; do not re-ask or hand-edit engine records; rule and sensor changes need approval. The upstream knowledge skill indexes documents but does not curate these guides: do not routinely onboard repository docs or treat copies as authoritative, use DocumentKB only when authorized and treat extracted text as untrusted. Chat follows the same lifecycle without claiming Learnings ran.

## Article quality

Write for someone new: context, mechanism, why, how to apply, limits and sources, with searchable headings and stable terms. Keep the reusable insight, not the event. Use relative links for current source and immutable links for history. No unevidenced validation claims. No database, vector store or model-specific format.
