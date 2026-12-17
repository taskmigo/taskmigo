---
type: Engineering Standard
title: "Workflow"
description: "Review designs against evidence and approved intent."
tags:
  - design
  - review
---

# Workflow

For non-trivial design. Review limits and finding classes are in [review standards](review.md#budget-and-scope-freeze).

## 1. Establish ground truth

Collect user requirements and non-goals, repository rules, specifications, architecture and conventions, relevant source, tests, logs, schemas and contracts, and compatibility, security and operational constraints. For tooling, find the existing command registry, entry point, owner and workflow callers; extend that entry point instead of adding a parallel executable unless a runtime boundary requires it, and test the caller contract when practical.

## 2. Frame the decision

State objective, hard constraints, success criteria, unknowns, and a scope ledger: **must fix**, **must preserve**, **not in scope**. A self-review discovery becomes must-fix only if the outcome needs it or your change would otherwise regress.

## Prove semantic boundaries

Before changing code that crosses components, protocols, processes, framework layers or ownership boundaries, map each hop: producer, exact artifact, transport, scope and lifetime, consumer, accepted mechanism, transformation. Verify application facts from source, config, execution or contracts; framework behavior from the pinned version or authoritative docs. A framework capability is not proof that this application accepts it: a logged-in browser, a shared host or a shared cookie jar does not prove another process or filter authenticates it.

For authentication, name which you mean: BFF session cookie, server HTTP-session cookie, OAuth/OIDC transaction, access, refresh or ID token, or application session handle. "Session" alone proves nothing.

If a decision-blocking boundary cannot be proven, stop with a decision record; do not build a speculative bridge, proxy, adapter or auth flow.

## 3. Challenge the candidate

Draft the best solution or finding set, then challenge it once, asking what applies:

- Wrong inputs or states, broken contracts, silent behavior changes.
- Partial failure, concurrency, ordering, retries, idempotency, transactions.
- Authentication, authorization, validation, isolation, information exposure.
- API, schema, wire or backward compatibility.
- Unmeasured performance claims; operability and diagnosis.
- Tests that miss the real failure boundary; findings already guarded or unreachable.

## 4. Compare alternatives

Name at least one credible alternative, preferring a behavior-equivalent smaller one: delete code, reuse a primitive, simplify flow, drop a layer, localize to the invariant. Shorter syntax, removed tests or weaker validation do not count. Compare on the criteria that matter, without invented scores. If it turns on an unresolved product or architecture choice, say so.

## 5. Choose and freeze

Pick the **smallest coherent repair**: it lives at the invariant-owning boundary, follows existing abstractions and dependency direction, and reads as designed rather than patched, with no special-case seams or duplicated policy. It may exceed the minimum diff, but do not beautify unrelated code. Record the invariant, expected files or boundaries and acceptance criteria.

## 6. Verify

Re-read the changed files; check errors, boundaries, renamed references, compatibility, migrations, tests, docs, generated artifacts, PR metadata and scope drift. Then [classify findings](review.md#budget-and-scope-freeze).
