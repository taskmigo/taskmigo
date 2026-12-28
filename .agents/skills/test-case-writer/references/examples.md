# Test case design examples

Use these examples to expand failure modes when relevant; they are not additional product requirements.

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

## Review examples

- Authorization: a successful administrator request does not prove that a basic user is denied; assert the denial and absence of side effects independently.
- Partial proof: a test asserting displayed language but not persisted language cannot prove both; split the case or leave it uncovered.
- Parameterization: combine equivalent text inputs only when their failure mechanism is shared; enumerate independently failing type/operator combinations.
- Regression: reproduce the reported failure on the base revision where possible, then verify the fixed revision. Report unavailable execution rather than inventing evidence.
