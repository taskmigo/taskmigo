---
name: e2e-test-writer
description: Design, write, refactor or review Taskmigo deployed end-to-end tests using native Playwright, specification-driven functional scenarios and deterministic verification.
---

# E2E test writer

Apply the [E2E guide](../../../e2e/README.md). This skill owns E2E authoring and review, not delivery orchestration.

## Discover and design

- Read the affected Product Specification at the reviewed revision. Identify stable requirement IDs, actors, permissions, preconditions, observable outcomes and relevant invariants.
- Review existing tests and related incidents before selecting scenarios. Consider success, invalid input, denial, conflicts, state transitions, persistence and relevant boundaries. Explain exclusions and select the least expensive layer that proves the outcome, using the [test layers standard](../../../docs/engineering/standards/test-layers.md); do not duplicate every rule in a browser. A scenario that fakes the server response or only calls the API usually belongs to a lower layer.
- Apply one functional scenario convention to observable business outcomes, protocols, security and infrastructure checks. Prefer file paths and scenario titles for execution selection; introduce native tags only when a concrete selection need justifies them. Do not classify scenarios by requirement source. Performance and visual suites retain their specialized conventions.
- Reference active requirements only; retired IDs in the retirement registry are never valid E2E annotations. Never manufacture a requirement ID or associate a test with a more comprehensive criterion than its assertions support. Track uncovered behavior in the existing delivery evidence.

## Implement

- Use the public E2E SDK, native `test.describe`, `test`, fixtures, `expect` and awaited `test.step`. Do not introduce Gherkin files, BDD dependencies, a step registry or a custom test runner.
- Keep metadata responsibilities distinct: the top-level test folder defines the Feature, `test.describe()` groups related behavior, `test()` defines scenarios, `test.step()` describes behavior, `tag` optionally selects execution subsets when path or title filters are insufficient, and `annotation` records traceability. Never encode requirement IDs or Feature grouping as tags; do not use `@business` or `@technical`. Use a native `issue` annotation when linking a relevant GitHub issue. Link an applicable documented Definition of Done or engineering contract through traceability metadata when its owning convention exists; do not invent a new ID taxonomy or claim verification from an annotation alone.
- Organize functional specs as `tests/<feature>/<scenario-group>.e2e.spec.ts`: descriptive full Feature and group names in lowercase kebab case, no empty placeholders. One folder owns one Feature; multiple files can group its scenarios. Derive Feature identity from the folder, not the describe title. Keep cross-cutting infrastructure checks under `infrastructure/` and specialized performance and visual suites separate. Do not group business flows by transport or implementation boundary. Use the existing `pnpm test` entry point with native Playwright filters rather than per-feature or per-tag package scripts.
- Use named native `test.describe()` groups for related scenarios and scoped fixtures, without a `Feature:` prefix. Give each scenario a behavior-focused title. When it verifies product intent, attach one or more native annotations of type `requirement`, each containing one active Product Specification ID. Prefer an exact AC when the scenario proves it; otherwise use the relevant BR, FR or UI ID. Only canonical full-capability IDs with a four-digit sequence are valid.
- When a scenario proves a catalogue case at this layer, add one native annotation per case: `{ type: "testcase", description: "TKT-001:<fingerprint>" }`, with the fingerprint from `node .github/policy/test-cases.mjs --fingerprint TKT-001` and only after reviewing the scenario against the case. Follow [test traceability](../../../docs/engineering/standards/test-traceability.md#test-case-traceability). Do not encode IDs in titles or tags.
- Use top-level Given, When, Then and optional And steps in order. Additional When/Then pairs may express a continuing journey. Given establishes preconditions, When performs the business action, Then asserts observable outcomes; And continues the preceding phase. Keep step labels declarative, not a list of clicks or selectors.
- Preserve native locator auto-waiting, meaningful negative assertions and persisted-state checks. Avoid fixed sleeps, ordered test dependencies, hidden shared state and retries that disguise defects. Use fixtures or existing helpers for setup and cleanup. Preserve technical assertions when refactoring.
- Scenarios run in parallel. Isolate them with unique data first. Use a native `lock` only for a resource that scenarios must share, and `-exclusive-` only when any other scenario would interfere. See [parallel execution and locks](../../../e2e/README.md#parallel-execution-and-locks).
- Engineering or protocol scenarios without a Product Specification mapping still require Feature grouping and Given/When/Then steps. Review the owning engineering contract or Definition of Done when applicable. Do not omit applicable product annotations or invent engineering IDs. Review every unannotated scenario explicitly.

## Verify and self-review

- Run discovery validation, guard regression tests, type checking and the affected deployed tests in the documented sequence. Review native Playwright reports, actual assertions and current-revision evidence. Use the scenario validator only for convention enforcement; keep the GitHub comment compact and publish the E2E commit status from native JSON; do not implement another Playwright reporter or outcome classifier.
- For each relevant requirement, reconcile scenario selection, expected success/failure, owning test boundary and execution evidence. Check isolation, stable data, meaningful assertions, negative outcomes, traceability and absence of redundant scenarios. Repair deficiencies and repeat the relevant checks.
- Treat a successful retry after a failed attempt as a flaky test, not a passing test. CI allows one diagnostic retry and fails on flaky outcomes. Keep tests independent across attempts, review native JSON/HTML evidence, and repair the underlying instability rather than increasing retries.
- An annotation or passing scenario alone does not certify complete acceptance-criterion coverage. Report missing or partial evidence, skipped tests, tool limitations and unresolved cases; never claim Ready from discovery or unrelated green jobs.
