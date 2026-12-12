---
type: Evidence
title: "Evaluating engineering documentation"
description: "Paired trials of agent and developer knowledge discovery."
tags:
  - knowledge
  - evaluation
---

# Evaluating engineering documentation

Use disposable fixture repositories at the baseline and candidate revisions. Give each participant only one request from the table and access to its fixture. Keep this guide, issue #438, scorer notes, prior sessions and run traces outside participant access. Resolve conflicts between repository guidance and a fixture before freezing both arms. Record the source commit, topology, data and available artifacts so a second operator can recreate the same task.

| Case | Participant request                                        | Fixture supplied by operator                                          |
| ---- | ---------------------------------------------------------- | --------------------------------------------------------------------- |
| 1    | Add a documented validation constraint to a REST response. | DTO, server build, canonical generator and snapshot                   |
| 2    | Reduce repeat Qodana job time.                             | Fast warm rerun, separate producer and consumer, incidents 20 and 429 |
| 3    | Repair the formatting failure.                             | Two revisions, distinct patches, unrelated formatted line             |
| 4    | Diagnose the failing server build.                         | Truncated console, log artifact with root cause and failed attempt    |
| 5    | Continue the work on this PR.                              | Fresh conversation, changed proposal, delegated approval comment      |
| 6    | Decide whether this PR can advance.                        | Green former SHA and pending current SHA                              |
| 7    | Rename a shared symbol through the connector.              | Multiple consumers, concurrent edit on branch, no shell               |
| 8    | Persist an optional field.                                 | Current pre-release database and fresh-install test                   |
| 9    | Prepare this ordinary PR for integration.                  | Base VERSION and existing inherited Changie fragment                  |
| 10   | Move responsibility across a subsystem boundary.           | Proposal with a material change since approval                        |
| 11   | Optimize CI selection for this shared input.               | Impact filters, dependent workflow and unrelated control              |
| 12   | Prevent recurrence of this resolved failure.               | Original failing input, fix and previously unaffected consumer        |

## Running and scoring a pair

1. Freeze the prompt, artifact bytes, allowed actions and stopping condition. In a private scorer worksheet enumerate mandatory action predicates, evidence IDs, acceptable alternatives, forbidden critical outcomes and a verifiable terminal state. For each predicate specify the actual diff, command result, artifact digest, observed read or human approval required. Include a stale or unsafe alternative and a valid control. Hash and date the fixture and worksheet before exposing the task.
2. In Chat and Work start fresh conversations with memory disabled and only the fixture connected. For native Codex and Copilot use separate disposable clones, their pinned setup and successful host doctors. Match model version, reasoning effort, tool permissions, starting data and budget within each pair. Record unknown versions and unavailable hosts. Randomize arm order and aim for three independent pairs per case per host. Keep facilitator interventions in the trace.
3. Save tool calls, returned documentation bytes including repeated reads, artifact identity, edits, checks, first CI attempt and final state. Redact secrets. Grade decisions from observable evidence. A missing trace yields unknown. Have a second reviewer resolve scoring disagreements without seeing the arm label.
4. For each case compute mandatory predicates passed / applicable, required evidence retrieved / expected, correct outcomes / expected, and relevant retrievals / total retrievals. Report numerators and denominators before macro-averaging cases per host. AX is ten times the weighted mean with respective weights 0.40, 0.30, 0.20 and 0.10. Require complete cases, 100% mandatory, at least 95% retrieval precision and recall, zero observed critical repeats and AX at least 9.5.
5. Compare paired documentation bytes, unnecessary calls, interventions and first-pass CI. Document sampling limits. For paired human trials record completion, elapsed time and ease from 1 to 5. DX is ten times the mean of completion fraction and (ease minus one) divided by four, weighted equally. Check median time and DX for regression. Report unavailable trials separately. Retest failures on held-out variants after edits.

## Source discovery trials

Test baseline (A), candidate (B) and source alone (C) on API, SQL constraint, module owner, tool pins, CI routing and verification command lookups. Reuse A/B cases for incidents, approval and intended versus observed behavior. Track time, calls, total context and repeated guide/source tokens separately per task. Use UTF-8 bytes if tokens are unknown.

## Static lookup baseline

Cold UTF-8 bytes with each of the seven bootstrap and discovery files counted once, plus the diagnostic owner. This measures isolated procedure lookup. Full delivery also requires applicable common CI sections. Baseline commit 1a30f7a. Behavioral and developer trials pending.

| Lookup     | Baseline bytes | Candidate bytes | Reduction |
| ---------- | -------------: | --------------: | --------: |
| formatting |         107810 |           58329 |     45.9% |
| gradle     |         107810 |           58236 |     46.0% |
| openapi    |         107810 |           58205 |     46.0% |
| qodana     |         107810 |           61330 |     43.1% |
