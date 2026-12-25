# Test cases

What must be true for users of Taskmigo, and which test proves it. There is one file for each [Product Specification](../../docs/index.md#product-specification) document. The [independent QC](../../docs/engineering/standards/independent-qc.md) writes, ranks and checks them.

The list holds only what a tool cannot derive: the cases, their risk and the test that proves each one. Totals and gaps are computed, so they are never out of date:

```bash
node .github/policy/test-cases.mjs --gaps
```

## Format

```md
- [x] A chosen language stays after a second choice. (GENERAL-AC-0003; feature; high)
  - `account-language.browser.test.tsx › a chosen language stays, also when the user chooses again`
- [ ] A chosen color stays after the connection restarts. (GENERAL-AC-0005; feature; medium)
```

- One line for each case: what the user can rely on, then the requirements (or `none`), the [layer](../../docs/engineering/standards/test-layers.md) that owns it and the risk.
- Layers: `unit`, `integration`, `component`, `feature`, `visual`, `e2e`. Risks: `high`, `medium`, `low`.
- A checked case names the tests that prove it: `ClassTest.method` for JUnit, `file.test.ts › title` for the others. A title may be shortened to a part that identifies it.
- An unchecked case has no test yet, or none that would notice the failure.

## Keep it true

The Policy workflow fails when a named test no longer exists, a requirement is not active, or no named test runs at the stated layer. When you rename or move a test, update its name here in the same pull request. When you remove the last test of a case, uncheck the case, so that the gap shows up in the totals. Everything else about a case is for QC to change.

A new or changed requirement gets its cases from QC in the same pull request. The workflow summary lists the requirements that have none.
