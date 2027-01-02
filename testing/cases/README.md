# Test cases

This catalogue states what users can rely on and where automated proof exists. Each `.feature` file holds the cases of one area, such as sign-in or Groups, so that it stays small enough to read whole. A [Product Specification](../../docs/index.md#product-specification) has one file or more, and each file names one specification. Independent Quality Control owns case design and the `@automated` tag.

## Schema

A file is one Gherkin `Feature`, named after its area. Its description starts with `Requirements: docs/product/<name>.md.` and so names the specification. A `Rule` groups the cases of one topic, and every case stands under one. Each case is a `Scenario` or a `Scenario Outline`. Start a new file for a new area instead of widening a file beyond one subject.

```gherkin
Feature: Ticket requirements
  Requirements: docs/product/tickets.md.

  Rule: Fields

    @feature/ticket-fields @TICKET-FIELD-FR-0004 @unit @medium @automated
    Scenario: TICKETS-TC-0001: A Field key keeps its case.
```

The name of a case is `<FILE>-TC-NNNN`, a colon, a space and then a human-readable title. `<FILE>` is the catalogue file that the case is created in, in capitals, such as `TICKET-SCREENS` for `ticket-screens.feature`. Each file numbers its cases on its own, with four digits and then, past `9999`, as many as the number needs. A title is one line.

The tags of a case start with what selects it to run, then hold the rest:

1. **Features:** one or more `@feature/<name>` of [features.json](../features.json), one for each feature whose change should run the case. A case that crosses features names each of them.
2. **`@smoke`:** on an end-to-end case of the [smoke set](../../e2e/README.md#smoke-set), after the features.
3. **The other tags:** requirements, layer, risk and, when a test implements the case, `@automated`.

Neither features, `@smoke` nor `@automated` are part of a fingerprint. The tests that prove a case [declare all of its features](../../docs/engineering/standards/test-layers.md#declare-the-feature), and at least one of them carries `@smoke` when the case does.

Each case has one or more active requirement IDs, or the explicit tag `@none`, exactly one layer and exactly one risk. `@none` cannot appear with a requirement. Allowed layers are `@unit`, `@integration`, `@browser:fine` or `@browser:touch`, `@visual` and `@e2e`; risks are `@high`, `@medium` and `@low`. The layer is that of the test that proves the case, the [lowest sufficient one](../../docs/engineering/standards/test-layers.md): a test at another layer cannot implement it. The risk is high for data, privacy, access or a blocked main task, medium for a wrong or confusing result with a workaround, and low for appearance or convenience.

The browser layer is written with the [profile](../../docs/engineering/standards/test-layers.md#browser-profiles) that runs the test: `@browser:fine` with a mouse, `@browser:touch` with touch. A case names one, so that it runs once in each engine, and both only when two cases would repeat each other. The tests of the case declare the same tags. A fingerprint and `--layer` name the layer `browser`, so a changed profile does not outdate a reference.

IDs are unique across catalogue files. A new case takes the prefix of its own file; a case keeps its ID when it is reworded or moved. Retire an ID only when a case is removed intentionally: add it under `ids` in [retired-ids.json](retired-ids.json), in a group with its issue and reason, mapped to its replacement IDs or `[]`. The policy compares the registry with the base revision and rejects reuse or removal of retired identities.

Bug regression case titles begin with `[#123]` after the ID and colon. Use the bug issue number first, falling back to the fixing PR number only if no issue exists. Preserve multiple distinct bug prefixes and do not prefix ordinary cases. The prefix is part of the title and therefore its fingerprint.

## Detail levels

Write a case so that a person understands it without the source code. The title states the observable behavior. Use a `Scenario` without steps when the title states it completely, as above.

Add steps only when setup, actions or assertions need more detail. Steps need at least one `When` and one `Then`, and do not repeat the title. `Given` holds the state, `When` the one action under test, and `Then` what a user or caller can observe.

```gherkin
    @feature/ticket-fields @TICKET-FIELD-FR-0006 @integration @high
    Scenario: TICKETS-TC-0003: Two registrations of one key at once create one Field.
      Given no Field exists with key "priority"
      When two authorized managers register Fields with that key concurrently
      Then exactly one registration succeeds
      And exactly one Field exists with key "priority"
```

Use concrete domain terms, actors, actions, values and observable outcomes. Do not repeat the specification text, prescribe the implementation or name selectors and classes. Use a `Scenario Outline` when only values differ, and keep independent failure modes in separate cases. Never trade clarity for fewer tokens. Steps may have Data Tables, and a `Scenario Outline` has `Examples`. Every placeholder in an outline must have a matching Examples column. Do not invent behavior where the Product Specification is silent; raise the question.

The official Cucumber parser reads the files. What it accepts beyond this format would be left out of a fingerprint, so it is reported: comments, descriptions of a case or a rule, doc strings, `Background`, tags on a `Feature`, `Rule` or `Examples`, names of `Examples`, `*` steps and text after the last `|` of a row.

## Automated cases and proof

`@automated` means that an automated test is implemented and declares the case's reference at the case's layer. It tells a reader of the file that the case has a test; no test declares the tag.

- Without the tag and with no reference is a valid gap.
- Without the tag and with a reference fails.
- With the tag and no reference fails.
- With the tag and a reference is implemented.

Test pass or failure, independent Quality Control verification and implementation status are separate evidence. The tag does not mean that the test passes or that Quality Control approved its assertions. CI never edits catalogue files.

Automated tests declare `testcase:<ID>:<fingerprint>` in framework metadata. The fingerprint names the version of the case that the test was written or reviewed against; it covers the title, the scenario and the layer. When you change one of these, review each referencing test and then declare the new value. [Test traceability](../../docs/engineering/standards/test-traceability.md#test-case-traceability) owns the syntax and the canonical form.

## Validate

```bash
node .github/policy/test-cases.mjs --gaps                 # catalogue only
node .github/policy/test-cases.mjs --fingerprint TICKETS-TC-0001  # the current reference of one case
node .github/policy/test-cases.mjs --trace                # list every runner's references and validate them
```

`--mode=agent` writes one JSON object per result and one summary object. Requirement coverage totals and gaps are derived from the cases. Active requirements with no case appear in the summary for Quality Control; they are not an automated proof claim.

## Query cases

Ask for what you need instead of reading a whole file. Every command prints JSON.

```bash
pnpm -s run repo cases list --feature tickets --status missing   # also --requirement, --layer, --risk, --rule, --file
pnpm -s run repo cases show TICKETS-TC-0001                      # whole case, fingerprint and reference
pnpm -s run repo cases tests TICKETS-TC-0001                     # the tests that declare it, by native discovery
pnpm -s run repo cases run TICKETS-TC-0001                       # run them; no executed test is a failure
pnpm -s run repo cases run --red TICKETS-TC-0001                 # passes only when they ran and failed
pnpm -s run repo cases evidence TICKETS-TC-0001                 # implementation, execution and Quality Control, kept apart
pnpm -s run repo cases impact --base "$(git merge-base origin/next HEAD)"
```

`tests` answers `implemented`, `outdated`, `missing` or `incomplete-discovery`; only the last one says nothing about the case. `impact` separates `confirmed` cases, whose case, requirement or test file changed, from `inferred` features, taken from the tests nearest to a changed source file. It is a starting point: for `unexplained` files, and for [shared code](../../docs/engineering/standards/test-layers.md#run-the-tests-of-a-feature-first), run the whole suite. `run` of a Playwright case needs the system that its layer needs. `evidence` can also join the results of a run and Quality Control's record, as [test reporting](../../docs/engineering/standards/test-reporting.md#evidence-of-a-test-case) describes. Discovery needs the dependencies named in [traceability](../../docs/engineering/standards/test-traceability.md#how-references-are-listed); `--source` limits it.
