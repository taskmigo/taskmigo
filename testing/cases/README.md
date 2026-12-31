# Test cases

This catalogue states what users can rely on and where automated proof exists. Keep one file for each [Product Specification](../../docs/index.md#product-specification), grouped under feature headings. Independent QC owns case design and the checkbox.

## Schema

Every case has a unique, immutable `<FILE>-TC-NNNN` ID and a human-readable name. `<FILE>` is the catalogue file that the case is created in, in capitals, such as `TICKET-SCREENS` for `ticket-screens.md`. Each file numbers its cases on its own, with four digits and then, past `9999`, as many as the number needs. Put all metadata on the next rendered line; end the name line with a Markdown hard break. Write each tag in its own inline code span.

```markdown
## Fields

- [ ] TICKETS-TC-0001: A Field key keeps its case.\
      `@feature/ticket-fields` `@TICKET-FIELD-FR-0004` `@unit` `@medium`
```

The tag line starts with what selects the case to run, then holds the rest:

1. **Features:** one or more `@feature/<name>` of [features.json](../features.json), one for each feature whose change should run the case. A case that crosses features names each of them.
2. **`@smoke`:** on an end-to-end case of the [smoke set](../../e2e/README.md#smoke-set), after the features.
3. **The other tags:** requirements, layer and risk.

Neither features nor `@smoke` are part of a fingerprint. The tests that prove a case [declare all of its features](../../docs/engineering/standards/test-layers.md#declare-the-feature), and at least one of them carries `@smoke` when the case does.

Each case has one or more active requirement IDs, or the explicit tag `@none`, exactly one layer and exactly one risk. `@none` cannot appear with a requirement. Allowed layers are `unit`, `integration`, `browser`, `visual` and `e2e`; risks are `high`, `medium` and `low`.

IDs are unique across catalogue files. A new case takes the prefix of its own file; a case keeps its ID when it is reworded or moved. Retire an ID only when a case is removed intentionally: add it under `ids` in [retired-ids.json](retired-ids.json), in a group with its issue and reason, mapped to its replacement IDs or `[]`. The policy compares the registry with the base revision and rejects reuse or removal of retired identities.

Bug regression case names begin with `[#123]` after the immutable Test Case ID and colon. Use the bug issue number first, falling back to the fixing PR number only if no issue exists. Preserve multiple distinct bug prefixes and do not prefix ordinary cases. The prefix is part of the title and therefore its fingerprint.

## Detail levels

Use Level 1 when the name states the complete observable behavior:

```markdown
- [ ] TICKETS-TC-0002: A Field key keeps its case.\
      `@feature/ticket-fields` `@TICKET-FIELD-FR-0004` `@unit` `@medium`
```

Use Level 2 when setup, actions or assertions need more detail. Add exactly one fenced `gherkin` block. The block starts with an unnamed `Scenario:` or `Scenario Outline:` and does not repeat the case name.

````markdown
- [ ] TICKETS-TC-0003: Two registrations of one key at once create one Field.\
      `@feature/ticket-fields` `@TICKET-FIELD-FR-0006` `@integration` `@high`

  ```gherkin
  Scenario:
    Given no Field exists with key "priority"
    When two authorized managers register Fields with that key concurrently
    Then exactly one registration succeeds
    And exactly one Field exists with key "priority"
  ```
````

Use concrete domain terms, actors, actions and observable outcomes. Gherkin supports steps, Data Tables, and `Examples` for Scenario Outlines. Every placeholder in an outline must have a matching Examples column. Do not invent behavior where the Product Specification is silent; raise the question. The official Cucumber parser reads the block. Its comments, descriptions, doc strings, tags and `*` steps are not part of this format and are reported.

Nothing else may stand under a case: other text would be left out of its fingerprint, so it is reported.

## Checkbox and proof

The checkbox means that an automated test is implemented and declares the case's reference at the case's layer:

- Unchecked with no reference is a valid gap.
- Unchecked with a reference fails.
- Checked with no reference fails.
- Checked with a reference is implemented.

Test pass or failure, independent QC verification and implementation status are separate evidence. A checked box does not mean that the test passes or that QC approved its assertions. CI never edits catalogue files.

Automated tests declare `testcase:<ID>:<fingerprint>` in framework metadata. The fingerprint names the version of the case that the test was written or reviewed against; it covers the title, the scenario and the layer. When you change one of these, review each referencing test and then declare the new value. [Test traceability](../../docs/engineering/standards/test-traceability.md#test-case-traceability) owns the syntax and the canonical form.

## Validate

```bash
node .github/policy/test-cases.mjs --gaps                 # catalogue only
node .github/policy/test-cases.mjs --fingerprint TICKETS-TC-0001  # the current reference of one case
node .github/policy/test-cases.mjs --trace                # list every runner's references and validate them
```

`--mode=agent` writes one JSON object per result and one summary object. Requirement coverage totals and gaps are derived from the cases. Active requirements with no case appear in the summary for QC; they are not an automated proof claim.
