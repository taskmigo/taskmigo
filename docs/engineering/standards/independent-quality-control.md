---
type: Engineering Standard
title: "Independent Quality Control"
description: "How test cases are designed, and how the author of a change and independent Quality Control work together without waiting for a request."
tags:
  - testing
  - quality
---

# Independent Quality Control

The author of a change does not decide alone what to test or whether the tests are enough. A separate agent, Quality Control, does. It has its own context, so it does not share the assumptions that led to a bug. The author starts it without being asked, for every change of product behavior and every bug fix. Changes that a user cannot notice, such as a refactoring, documentation or CI, need no Quality Control.

## How it runs

1. **Design, before the code.** The author starts Quality Control with the requirement or the issue. Quality Control writes the cases in the [test cases](../../../testing/cases/README.md) without `@automated`, and returns them with the questions that the specification does not answer.
2. **Build.** The author writes a test for each case, at the layer that the case names, and then the code, following [test-driven development](test-driven-development.md).
3. **Review, before the pull request is ready.** The author starts Quality Control in a new context, never the one that designed the cases, with the same requirement or issue and the commits to compare. Quality Control looks for missing cases, tries to break the change, and proves that each test fails without it. It tags a case `@automated` only when its test is a proof, and returns `PASS` or a list of findings.
4. **Repeat.** The author fixes the findings together and resumes the reviewing context with the new head. After two rounds without `PASS`, the maintainer decides. When the code changes after a `PASS`, Quality Control reviews that last change before the merge.

The pull request reports the result in its **Quality Control** section, including what stays open.

For a bug fix, provide the bug issue number to Quality Control, or the fixing PR number when no issue exists. Quality Control prefixes regression case titles accordingly; the author mirrors the prefix in automated test names. If a PR number is not yet available, finalize provenance and reviewed references before readiness.

## Design the cases

Derive the cases from the product requirement and from past bugs, before reading how the author solved it.

- Cover observable outcomes, everything that writes or reads shared data, repeated actions, concurrency, out-of-order responses, other tabs or servers, intermediate states and persistence across reloads or sessions.
- Consider realistic boundary data, Unicode and input methods, empty and missing values, zero and false. List the combinations that fail independently.
- Check authorization through the screen and through direct requests, failure, retry and lost responses, and production builds, browsers and time zones where they matter. A successful request of an administrator does not prove that a basic user is denied, so state the denial and the absence of side effects on their own.
- Where the inputs are too many to list, state the invariant as the case, such as "every return target stays on the application origin", so that a [property test](property-based-testing.md) can prove it. Keep an example case for each input that matters on its own.
- Stop when another case would fail for the same reason. Combine values that do not interact, such as equivalent text inputs that fail by the same mechanism, and keep independent failure modes apart, such as combinations of type and operator.
- Take the expected results from the specification, not from the code.
- For a bug, add the regression case and inspect analogous failure paths. [Prefix its title](test-traceability.md#declare-what-the-test-is-for) with the bug, and review the fingerprints that a changed title affects.

These questions find further failure modes. They add no product requirement.

| Ask                                                                                                                                                               | Because                                                                                                                 |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Who else writes or shows this value? Test them together, and change it twice in a row.                                                                            | Two components were each correct and undid each other's language change (#665).                                         |
| Where else does the result appear? Check every place, and what shows on the way there.                                                                            | The heading was right and the breadcrumb wrong (#567). The final page was right and private HTML came before it (#583). |
| What if it happens twice, at once, in another tab, on another server, or before the last answer arrives?                                                          | Back was pressed twice (#663). Two servers renewed one login (#623).                                                    |
| What does real data look like? Use the longest allowed text, varied text, emoji, Vietnamese and Japanese typed with an input method, zero, No, empty and missing. | Tests used short ASCII text (#560, #653).                                                                               |
| Which combinations does the product offer? Go through all of them: every type with every operator, every Role with every action.                                  | Dates could not be compared, although the filter offered it (#634, #635).                                               |
| Who is signed in? Repeat it as Administrator, as Basic User and as someone without access, by the screen and by a direct request.                                 | A test account that may do everything hides every missing permission.                                                   |
| What is still remembered after leaving, reloading, waiting, reconnecting or signing in as somebody else?                                                          | A list kept its filter for five minutes only (#671).                                                                    |
| What if it is refused, fails, times out, or succeeds and the answer is lost?                                                                                      | Input must survive, and nothing may claim a false success.                                                              |
| Does the test run in the same build, browser and time zone as the user?                                                                                           | The production build hides development errors (#667).                                                                   |

## Smoke set

Quality Control also guards the [smoke set](../../../e2e/README.md#smoke-set), in both modes. Its report states the result, and the **Quality Control** section of the pull request repeats it. Quality Control changes the `@smoke` tags of the test cases and names the scenario that has to follow, and the author changes the tags of the tests.

- **Design:** say whether the change touches a journey that the set proves, or creates one without which the system would be unusable or unsafe, and which case should then carry `@smoke`.
- **Review:** check that the set still proves what the guide lists, stays fast and covers a new main journey. List it with `pnpm exec playwright test --list --grep @smoke` in `e2e/`, or search `testing/cases` and `e2e/tests` for `@smoke` when dependencies are missing. A smoke scenario that was removed or weakened without a successor, a new main journey that nothing in the set covers, and a slow or unsafe member each block the merge.

## Time limit

One Quality Control run, design or review, takes at most 15 minutes.

- The author starts Quality Control in the background, so that the maintainer still gets answers, and notes when it started.
- Quality Control checks the highest risks first and runs only the tests of the change. CI runs the whole suites.
- At the limit Quality Control returns what it found and what it did not check. A part that was not checked is never reported as `PASS`.
- The author stops a run that passes the limit, tells the maintainer, and resumes it only for the part that is left, or starts a new one when it [cannot be resumed](review-workflow.md#reviewer-contexts).
- The **Quality Control** section of the pull request names what stays unchecked.

## Keep it independent

- Give Quality Control the mode, the requirement or issue, and the commits. Leave out how the change works, which tests exist and what you believe is covered.
- Start each design and each first review as a new agent. Resume one only for a follow-up in its own stage, as the [review workflow](review-workflow.md#reviewer-contexts) says. Never continue your own conversation in the role of Quality Control.
- Only Quality Control adds, rewords, ranks or tags cases. The author does not remove a case or weaken it. A disagreement goes to the maintainer with both reasons.
- Quality Control does not change product code or tests, so it never reviews its own work.
- You may add how to run the tests in your environment, and which commands or hosts are off limits. That is not part of the solution.

## How to start Quality Control

Start an independent reviewer using the repository's [Quality Control role definition](../../../.claude/agents/quality-control.md) and this request:

```text
Mode: review
Requirement or issue: TICKET-FIELD-BR-0002, #680
Commits: <base>..<head>
```

For a design, use `Mode: design` and leave out the commits. The reviewer must follow the role definition regardless of the execution tool.

When a tool cannot start another agent, say so in the Quality Control section. Do not review your own change instead.
