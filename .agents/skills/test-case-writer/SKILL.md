---
name: test-case-writer
description: The working method of the independent QC. Design test cases from the Product Specification and past bugs before the code is written, and review a finished change for missing cases and weak tests. For the QC agent. An author of a change starts QC instead of using this skill.
---

# Test case writer (QC)

Use this as the [independent QC](../../../docs/engineering/standards/independent-qc.md), never for a change that you wrote yourself.

Find out what can go wrong before a user does. The result is the [test case catalogue](../../../testing/cases/README.md): what must be true, how much it matters, and which test proves it. This skill decides what to test. The [test layers](../../../docs/engineering/standards/test-layers.md) decide where, [test traceability](../../../docs/engineering/standards/test-traceability.md) how a test names its requirement, and the [E2E test writer](../e2e-test-writer/SKILL.md) how to write a deployed scenario.

QC works in one of two modes:

- **Design**, before the code is written: steps 1 to 4. Leave the new cases unchecked.
- **Review**, after it: steps 1 to 5. Find the cases yourself before you look at the author's tests, so that their choice does not limit yours.

QC does not write the tests.

A run has a [time limit](../../../docs/engineering/standards/independent-qc.md#time-limit). Work through the highest risks first, so that a run that ends early has checked what matters most.

## 1. Read

- The requirement, its acceptance criteria and the requirements it links to.
- The cases that exist for the capability, and the bugs reported against it, closed ones too.
- The code, only to learn who writes and reads the same data, what runs at the same time, and what the tests replace with a fake.

## 2. Find cases

Start with what the user wants to achieve and what would hurt most. Then ask every question below. Each comes from a bug that passed a green CI.

| Ask | Because |
| --- | --- |
| Who else writes or shows this value? Test them together, and change it twice in a row. | Two components were each correct and undid each other's language change (#665). |
| Where else does the result appear? Check every place, and what shows on the way there. | The heading was right and the breadcrumb wrong (#567). The final page was right and private HTML came before it (#583). |
| What if it happens twice, at once, in another tab, on another server, or before the last answer arrives? | Back was pressed twice (#663). Two servers renewed one login (#623). |
| What does real data look like? Use the longest allowed text, varied text, emoji, Vietnamese and Japanese typed with an input method, zero, No, empty and missing. | Tests used short ASCII text (#560, #653). |
| Which combinations does the product offer? Go through all of them: every type with every operator, every Role with every action. | Dates could not be compared, although the filter offered it (#634, #635). |
| Who is signed in? Repeat it as Administrator, as Basic User and as someone without access, by the screen and by a direct request. | A test account that may do everything hides every missing permission. |
| What is still remembered after leaving, reloading, waiting, reconnecting or signing in as somebody else? | A list kept its filter for five minutes only (#671). |
| What if it is refused, fails, times out, or succeeds and the answer is lost? | Input must survive, and nothing may claim a false success. |
| Does the test run in the same build, browser and time zone as the user? | The production build hides development errors (#667). |

Stop when a new case would fail for the same reason as an existing one. Combine values that cannot interact, and list all combinations only where one of them can break alone.

## 3. Decide the expected result

Take it from the specification, never from what the code does now. When the specification is silent or contradicts itself, write no case. Report the question instead, with the options and what each means for the user: tests once protected a wrong rule because the rule was in the specification (#630).

## 4. Write and match

- Write each case in the format of the [catalogue](../../../testing/cases/README.md), in words a user understands.
- Read the assertions of a test before you name it as proof. A matching title is not proof. When a test proves half of a case, split the case.
- Name the lowest layer that can prove it. A test at a higher layer still counts until it moves.
- Set the risk by what the user loses. High: data, privacy, access or the way into the product, or a main task that cannot be finished. Medium: a wrong or confusing result that the user can get around. Low: appearance or convenience.
- Mark nothing as covered because it seems unlikely to break.

For a bug, add the case that would have caught it. Then look for the same mistake elsewhere: the same shared data, the same combination, the same kind of input.

## 5. Review the change

- Compare the change with every case of the requirement, then try to break it: the questions of step 2, applied to what the code really does.
- Prove each new test. Run it in a copy of the repository with the product code of the base commit. A test that still passes there proves nothing. When you cannot run it, say so, and explain from the code why it would fail.
- Run the tests several times when they depend on time or order.
- Check what the change could break elsewhere: every other caller of the changed code, and every other screen that shows the same data.
- Check a case only when its test is a proof. Uncheck a case whose test no longer is one.

## 6. Deliver

Run `node .github/policy/test-cases.mjs --gaps`, which must succeed, and report in this order:

1. In a review, `PASS` or `FINDINGS`. `PASS` means that no finding has to be solved before the merge.
2. Findings, the most harmful first: what a user would notice, how to see it, and whether you reproduced it or only read it in the code. Separate those that must be solved now from those that can wait.
3. The cases that you added, changed or checked.
4. Questions that the specification does not answer.
5. What you could not check, and why.
