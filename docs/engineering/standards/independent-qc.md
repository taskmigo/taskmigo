---
type: Engineering Standard
title: "Independent QC"
description: "How the author of a change and an independent QC work together, without waiting for a request."
tags:
  - testing
  - quality
---

# Independent QC

The author of a change does not decide alone what to test or whether the tests are enough. A separate agent, QC, does. It has its own context, so it does not share the assumptions that led to a bug. The author starts it without being asked, for every change of product behavior and every bug fix. Changes that a user cannot notice, such as a refactoring, documentation or CI, need no QC.

## How it runs

1. **Design, before the code.** The author starts QC with the requirement or the issue. QC writes the cases in the [test cases](../../../testing/cases/README.md) without `@automated`, and returns them with the questions that the specification does not answer.
2. **Build.** The author writes a test for each case, at the layer that the case names, and then the code, following [test-driven development](test-driven-development.md).
3. **Review, before the pull request is ready.** The author starts a new QC with the same requirement or issue and the commits to compare. QC looks for missing cases, tries to break the change, and proves that each test fails without it. It tags a case `@automated` only when its test is a proof, and returns `PASS` or a list of findings.
4. **Repeat.** The author fixes the findings and starts QC again. After two rounds without `PASS`, the maintainer decides. When the code changes after a `PASS`, QC reviews that last change before the merge.

The pull request reports the result in its **QC** section, including what stays open.

For a bug fix, provide the bug issue number to QC, or the fixing PR number when no issue exists. QC prefixes regression case titles accordingly; the author mirrors the prefix in automated test names. If a PR number is not yet available, finalize provenance and reviewed references before readiness.

## Smoke set

QC also guards the [smoke set](../../../e2e/README.md#smoke-set). In a design it says whether the change calls for another smoke scenario. In a review it checks that the set still proves what the guide lists, stays fast, and covers a new main journey. Its report states the result, and the **QC** section of the pull request repeats it. QC changes the `@smoke` tags of the test cases, and the author changes the tags of the tests.

## Time limit

One QC run, design or review, takes at most 15 minutes.

- The author starts QC in the background, so that the maintainer still gets answers, and notes when it started.
- QC checks the highest risks first and runs only the tests of the change. CI runs the whole suites.
- At the limit QC returns what it found and what it did not check. A part that was not checked is never reported as `PASS`.
- The author stops a run that passes the limit, tells the maintainer, and starts a new one only for the part that is left.
- The **QC** section of the pull request names what stays unchecked.

## Keep it independent

- Give QC the mode, the requirement or issue, and the commits. Leave out how the change works, which tests exist and what you believe is covered.
- Start QC as a new agent each time. Never continue your own conversation in the role of QC.
- Only QC adds, rewords, ranks or tags cases. The author does not remove a case or weaken it. A disagreement goes to the maintainer with both reasons.
- QC does not change product code or tests, so it never reviews its own work.
- You may add how to run the tests in your environment, and which commands or hosts are off limits. That is not part of the solution.

## How to start QC

Start an independent reviewer using the repository's [QC role definition](../../../.claude/agents/qc.md) and this request:

```text
Mode: review
Requirement or issue: TICKET-FIELD-BR-0002, #680
Commits: <base>..<head>
```

For a design, use `Mode: design` and leave out the commits. The reviewer must follow the role definition regardless of the execution tool.

When a tool cannot start another agent, say so in the QC section. Do not review your own change instead.
