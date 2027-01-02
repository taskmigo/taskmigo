---
type: Engineering Standard
title: "Test-driven development"
description: "The Red-Green-Refactor workflow for a change of behavior, the evidence it leaves and its exceptions."
tags:
  - testing
---

# Test-driven development

A test that never failed has not shown that it can. For every change of product behavior and every bug fix, write the test first and see it fail for the intended reason. [Independent Quality Control](independent-quality-control.md) still owns the cases and judges whether the test proves them: a test that went from red to green is not thereby correct.

## Workflow

1. Investigate the requirement or bug.
2. Start [Quality Control in design mode](independent-quality-control.md#how-to-start-quality-control). Quality Control writes the cases.
3. Get the affected cases: `pnpm -s run repo cases list --requirement <ID>` and `cases show <ID>`.
4. Write the native test for each case at its layer, with its metadata. Prefer Arrange, Act and Assert. Only add the compiling stubs that a new API needs, without behavior.
5. **Red:** `pnpm -s run repo cases run --red <ID>` passes only when tests ran and failed. Read the reported message: it must be the missing behavior.
6. **Green:** write the behavior, then `pnpm -s run repo cases run <ID>`.
7. **Refactor** with the tests green.
8. Start a fresh Quality Control review, run the [tests of the feature](test-layers.md#run-the-tests-of-a-feature-first), and let CI run the suites. The [test report](test-reporting.md) shows what ran.

## Evidence

Put in the pull request's Quality Control section, for each new or changed case: the red command, the revision it ran at and the one-line assertion message, then the passing result. The revision is a commit or, before one exists, the base commit with a note that the change is uncommitted.

## What does not count as red

- A compilation, import or collection error, or no executed test.
- A failure of infrastructure: a missing server, database, browser or credential, or a timeout without an assertion.
- A failure of another assertion than the one that states the behavior.

## Exceptions

Say which one applies and why in the pull request. Quality Control judges it.

| Case                                                                | Instead of red                                                              |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Refactoring, documentation, build or CI without observable behavior | Existing tests pass before and after                                        |
| Characterization of behavior that already works                     | Break the behavior once on purpose and show that the test fails             |
| Visual approval                                                     | The [screenshot review](../../design/README.md)                             |
| Race or timing that cannot fail on demand                           | A deterministic reproduction of the interleaving, or the reason none exists |
| A test that needs a deployed system that is not available           | The failing run in CI, linked                                               |

## When a property or a mutant fails

- A [property](property-based-testing.md) failure is a real input. Decide from the requirement whether the code or the property is wrong; do not narrow the generator until it passes.
- A [mutation survivor](mutation-testing.md#read-a-result) says that a test would accept wrong code. Assert what the requirement says, not what the code returns today.

## Never weaken the specification

Do not change a Quality Control case, an assertion or an approved screenshot so that a test passes. When the case is wrong, tell Quality Control or the maintainer with both reasons. Do not delete or skip a test to get green.
