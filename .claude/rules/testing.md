---
paths:
  - "e2e/**"
  - "visual/**"
  - "testing/**"
  - "**/*.test.ts"
  - "**/*.test.tsx"
  - "**/src/test/**"
---

# Testing knowledge routing

Read `docs/engineering/standards/test-layers.md` and `docs/engineering/standards/test-traceability.md`. Every test declares its feature, and a behavior change keeps the smoke set of `e2e/README.md` current. For deployed E2E authoring use `e2e-test-writer` and `e2e/README.md`. Independent Quality Control follows `docs/engineering/standards/independent-quality-control.md`.

Declare Vitest tags on each `test()` or `describe()` with the constants of `client/test/tags.ts`, such as `Features.Tickets`. Never use `@module-tag`. A test that a browser runs also declares `Browsers.Fine` or `Browsers.Touch`, by [browser profiles](../../docs/engineering/standards/test-layers.md#browser-profiles); write it for one of them.
