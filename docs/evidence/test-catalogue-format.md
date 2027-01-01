---
type: Evidence
title: "Test case catalogue format decision"
description: "Why the test case catalogue stays in Gherkin, compared with YAML and JSON for issue #862."
tags:
  - testing
---

# Test case catalogue format

Phase 3 of [#862](https://github.com/taskmigo/taskmigo/issues/862). **Decision: keep Gherkin.** The problem found in the [baseline](testing-baseline.md) is retrieval of one case, which a query over the existing files solves without moving 1,305 cases.

## Measured

All 1,305 cases at revision `762c053`, converted from the parsed model to one YAML list item each with the same fields, and to the parsed JSON.

| Format         | Characters | Compared with Gherkin |
| -------------- | ---------: | --------------------: |
| Gherkin        |    390,791 |                     — |
| YAML           |    462,912 |                  +18% |
| JSON as parsed |    595,471 |                  +52% |

Parsing every file takes 46 ms. Only 124 cases have steps: the rest are one tag line and one title, which Gherkin writes in two lines and YAML in seven or more. Tag lines are 29% of the catalogue; they repeat no requirement or scenario text, and they are what feature selection and traceability read.

## Against the criteria

| Criterion                                            | Gherkin today                                                                                                    |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Machine readability and validation                   | Official parser; [the policy](../../testing/cases/README.md) rejects everything that would leave the fingerprint |
| Human review                                         | One case is a readable block in a diff                                                                           |
| Preconditions, actions, outcomes, invariants         | `Given`, `When`, `Then` and `Rule`                                                                               |
| Parameterized data and independent failure modes     | Data Tables and `Scenario Outline`; one case for each failure mode                                               |
| Concurrency requirements                             | Stated in the title or steps; no separate field has been needed                                                  |
| Merge conflicts                                      | Eight files, and features share a file. Splitting files needs no new format                                      |
| Identity, traceability, fingerprint, stale detection | In place, with retired IDs kept across revisions                                                                 |
| File granularity                                     | One file for each product specification, which QC owns                                                           |

The fingerprint is computed from the parsed `[layer, title, scenario]`, so a later migration could keep every fingerprint. It would still cost a new parser and schema, a rewrite of eight files and every open branch, and it would gain nothing measured here. A YAML catalogue is also no step toward execution: no format here is executable, and none should be.

## Revisit when

A case needs a field that tags and steps cannot express, or targeted retrieval (`pnpm run repo cases`) proves too slow or too large.
