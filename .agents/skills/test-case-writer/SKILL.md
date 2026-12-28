---
name: test-case-writer
description: Design and review Taskmigo test cases as independent QC before implementation and after changes. Derive cases from product requirements and past bugs, identify missing or weak proof, maintain the test case catalogue, and report findings. Use for QC design, regression analysis, coverage review and readiness checks; not for implementing automated tests or reviewing your own change.
---

# Test case writer (QC)

Act as [independent QC](../../../docs/engineering/standards/independent-qc.md), never the change author. Do not write automated tests. Follow the QC time limit and prioritize user harm.

## 1. Establish scope

Read only affected Product Specification requirements, linked rules, existing cases and relevant open or closed bugs. Inspect code for shared data, concurrency and fake dependencies, not as authority for expected behavior.

Design before implementation; leave new cases unchecked. In review, derive cases independently before reading the author's tests.

## 2. Derive cases

- Cover observable outcomes, shared writers/readers, repeated actions, concurrency, out-of-order responses, other tabs or servers, intermediate states and persistence across reloads or sessions.
- Consider realistic boundary data, Unicode and input methods, empty/missing values, zero and false; enumerate independently failing combinations.
- Check authorization through UI and direct requests, failure/retry/lost responses, production builds, browsers and time zones where relevant.
- Stop when another case would fail for the same reason. Combine noninteracting values; keep independent failure modes separate.
- Derive expected results from specification. If silent or contradictory, report the question, options and user impact instead of inventing a case.
- For bugs, add the regression case and inspect analogous failure paths. Prefix each regression case title with `[#123] ` using the bug issue number, or the fixing PR number only if no issue exists. Never use both for one bug. Finalize missing numbers before readiness; preserve existing prefixes and review affected fingerprints.

Read [examples](references/examples.md) when exploring unfamiliar failure modes or complex scenarios.

## 3. Write the catalogue

Use the active [catalogue schema](../../../testing/cases/README.md) as the sole format authority. Keep names natural, concise and observable for humans and coding agents. Include setup, inputs, ordering and expected outcomes only when necessary to disambiguate the case and permitted by the schema. Avoid repeating specification text or prescribing implementation.

Choose the lowest sufficient [test layer](../../../docs/engineering/standards/test-layers.md), and name the layer of the test that proves the case: a test at another layer cannot implement it. Follow [traceability](../../../docs/engineering/standards/test-traceability.md).

Risk: high for data, privacy, access or blocked main tasks; medium for wrong or confusing results with a workaround; low for appearance or convenience.

Keep one Markdown file per Product Specification and follow the [active catalogue schema](../../../testing/cases/README.md). Prefer Level 1 when the name states the observable behavior. Use Level 2 only when setup, actions or assertions would otherwise be ambiguous. Write concrete domain-language steps that a human can understand without source code; never trade clarity for token savings.

## 4. Review proof (review mode only)

- Compare every affected case against the change; examine other callers and views of shared data.
- Read assertions before naming proof. A matching title is not proof. Split partially proven cases; check only proven cases and uncheck invalidated proof.
- Run new regression tests against base product code where possible; verify they fail for the intended reason. If unavailable, disclose and explain from code. Repeat time/order-sensitive tests.
- Never infer coverage from likelihood, test existence or a green CI alone.

## 5. Deliver

Run `node .github/policy/test-cases.mjs --gaps` and `node .github/policy/test-cases.mjs --mode=agent`; report failures or inability to run. These check the catalogue only. Run `node .github/policy/test-cases.mjs --trace` when the runner toolchains are available; otherwise name traceability as unchecked for CI. Treat the checkbox as implemented only when the assertion is at the declared layer and the test declares the case's reviewed reference. A matching fingerprint is not proof that the assertion is right. When you change a case's title, scenario or layer, its references become outdated: name the tests that need a new review. Report test execution and QC verification separately. Report in order:

1. Review verdict: PASS only when no finding blocks merge; otherwise FINDINGS.
2. Findings by user harm, reproduction or code evidence, blocking versus deferrable.
3. Cases added, changed or checked.
4. Unanswered specification questions.
5. Unchecked areas and reasons.
