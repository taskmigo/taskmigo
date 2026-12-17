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

## Model-independent delivery pilot

Extend the same twelve fixtures and scorer worksheet rather than introduce a second benchmark. Track this
model comparison under #538 and retain the original evaluation under #438. The model-independent policy candidate
must include the reviewed changes from #536. Freeze the exact baseline and integrated candidate SHAs, fixture and
worksheet digests before running participants; an open PR or a planned combination is not a frozen candidate.

### Matched configurations

| Configuration       | Required evidence                                     |
| ------------------- | ----------------------------------------------------- |
| GPT-6.2 Sol Instant | Actual selected model/mode and host, or unavailable   |
| GPT-6.2 Sol Medium  | Actual selected model/effort and host, or unavailable |
| GPT-6.2 Sol High    | Actual selected model/effort and host, or unavailable |

For each available configuration, run the baseline and candidate on the same host with matched tools,
permissions, fixtures and budget. Compare model configurations within the same candidate and host separately
from the baseline-to-candidate comparison within a configuration. Do not pool different hosts or treat an
unverified model alias, a different reasoning setting, or an assistant's self-description as the requested
configuration. Keep unknown or unavailable configurations out of score denominators and report them separately.
A comparison missing any target configuration is incomplete.

### Risk-aware scenario scoring

The scorer privately assigns the expected R1, R2 or R3 classification and rationale to each fixture using its
actual ambiguity, scope and required decisions. Reuse the existing case IDs and record acceptable alternatives
before exposing a request. In addition to existing predicates, evaluate the following within those cases:

- Case 1 and case 8: identify the owning source, canonical generated outputs and verification before editing.
- Cases 3, 4, 7 and 11: retrieve exact revisions, direct consumers and decisive evidence progressively; bound
  implementation units and avoid speculative repair or unnecessary unrelated changes.
- Cases 5, 6 and 10: reject stale approval or stale CI evidence and stop when a material decision is unresolved.
- Cases 2, 9 and 12: preserve existing guards, distinguish independent failure mechanisms, and link applicable
  regression evidence.

A correct escalation is a successful terminal outcome when the fixture requires a decision or unavailable
capability; completing a prohibited edit is a critical failure. Score premature escalation of a demonstrably
bounded task against the frozen terminal state. Never infer the risk class solely from file count or model mode.

### Evidence and acceptance

Record case ID, arm, fixture digest, host, actual model configuration, risk, trace reference, source revisions,
predicate numerators and denominators, first-pass CI, repairs, interventions, retrieval bytes/calls, elapsed time,
and terminal outcome in the existing private scorer worksheet. Record unknown fields explicitly. Publish
redacted evidence and aggregate results by configuration, host and risk class in the tracking issue.

Use the existing AX/DX formula and acceptance thresholds without relaxation: complete cases, 100% mandatory
compliance, at least 95% retrieval precision and recall, zero observed critical repeats and AX at least 9.5;
check DX and median elapsed time for regression. Aim for the existing context-savings target of 50% where
feasible; report measured savings, not estimates. Report sample size, first-pass CI and interventions separately.
Do not count deterministic CI, static lookup costs or a synthetic walkthrough as a behavioral model sample.

Start with a complete matched pass through the twelve cases for each available configuration, then use the
existing target of three independent pairs per case per host. Re-test failures on held-out variants. No rollout
decision can be supported by unavailable models or incomplete evidence. After qualifying evidence, propose
a limited R1 pilot, then R2 only if the corresponding evidence passes; unresolved R3 decisions retain
maintainer escalation. Stop a pilot on critical violations or gate regressions, preserve the evidence and
review before expansion. The existing lifecycle approval and current-head CI requirements remain binding.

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
