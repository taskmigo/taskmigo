---
type: Engineering Standard
title: "Test layers"
description: "Which test layer owns which behavior, and how to move a test."
tags:
  - testing
---

# Test layers

Put a test at the lowest layer that still proves the behavior. A failure then points at the code that caused it, and the slower layers stay small.

## Responsibilities

A layer is what a test needs in order to run.

| Layer       | Needs                                                      | Owns                                                                                                                  | Does not own                                                       |
| ----------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Unit        | Node.js or a JVM (Vitest, JUnit), with jsdom where useful  | Pure logic, data transformations, business rules and architecture rules                                               | Anything that needs a real browser or database                     |
| Browser     | A real browser and a fake backend (Vitest Browser Mode)    | States, keyboard, pointer, touch, focus and accessibility of components; forms, lists and dialogs; the client runtime | A real backend and its business rules                              |
| Integration | A real database or Redis, or the whole application context | Constraints, transactions, authorization, and HTTP status, error code and body                                        | Every combination that a unit test already proves                  |
| Visual      | Playwright on the production build with mock HTTP          | Approved screenshots, responsive layout and themes                                                                    | Business flows, keyboard behavior, form values and request content |
| End-to-end  | Playwright on a deployed system on Kubernetes              | Critical journeys and real boundaries: sign-in, sessions, the BFF, persistence, several pods and recovery             | Faked responses and every invalid input                            |

A unit test may start a small in-memory Spring context for the class under test.

Accessibility is checked with axe-core at the browser layer, and supplemented by manual review.

Storybook belongs to the browser layer. A story shows one state of a `@taskmigo/ui` component, and every story also runs as a test: it renders without an error and passes axe-core in Chromium. Keep behavior in a browser test beside the component, which runs in every supported engine. Use a `play` function only to reach the state that the story shows.

## Name the file

Every test file names its layer. The policy check rejects a `.test`, `.spec`, `Test`, `Tests` or `IT` file that names none.

| Layer       | TypeScript              | Java               |
| ----------- | ----------------------- | ------------------ |
| Unit        | `*.unit.test.ts(x)`     | `*UnitTest`        |
| Browser     | `*.browser.test.tsx`    |                    |
| Integration | `*.integration.test.ts` | `*IntegrationTest` |
| Visual      | `*.visual.spec.ts`      |                    |
| End-to-end  | `*.e2e.spec.ts`         |                    |

Tests of the tooling itself are outside these layers: `*.test.mjs` and `*.spec.mjs`, and in `visual/` the `*.test.ts` files outside `visual/screens/`. To run one layer:

```bash
(cd client && pnpm test --project unit)
(cd client && pnpm test --project browser)
(cd client && pnpm test --project integration)
(cd server && ./gradlew test --tests '*UnitTest')
(cd server && ./gradlew test --tests '*IntegrationTest')
(cd e2e && pnpm test)            # end-to-end
(cd visual && pnpm verify)       # visual
```

Some runs differ from the file name:

- The `color` project, not `unit`, runs the exhaustive color tests.
- `communication.unit.test.ts` also runs in the `browser` project, to check the kernel in real browsers.
- The Gradle `test` task leaves out the OpenAPI generation and PostgreSQL benchmark tests, which have their own tasks.
- A Gradle `test` filter that matches nothing succeeds, so check the spelling.

## Choose the layer

- **The test replaces the server response** to show what the screen does: it is a browser test. Keep it end-to-end only when it needs what the real server did, such as a Ticket that was saved although its response was lost.
- **The test only calls the API:** it is an integration test. Keep it end-to-end only when it needs the deployed system, such as concurrent requests to several pods, or the BFF itself.
- **The test operates one shared component:** write it beside that component, even if only one screen uses it.
- **A visual test needs an interaction** to reach the state it captures: perform the interaction and wait for that state. Assert the outcome of the interaction in a browser test.

### Older browsers

Only the browser layer runs in the oldest supported versions of Chromium, Firefox and WebKit. Visual and end-to-end tests run in the current Chromium, so they do not show that an older browser works, and no layer runs the production build in an older one. The [browser support policy](../client/native-typescript.md#browser-support-policy) owns the versions and the CI jobs.

- **The behavior depends on the browser**, such as input, focus, navigation, Workers or CSS: prove it in a browser test, even when an end-to-end journey also passes through it.
- **An end-to-end test operates the screen:** its browser part moves to a browser test, never only to an integration test.

[Test traceability](test-traceability.md) owns requirement metadata, bug title prefixes and the rules against duplicates. The [UI testing standard](../../design/README.md) owns screenshots and their approval, [server tests](../server/testing.md) the server conventions, and the [E2E guide](../../../e2e/README.md) the deployed suite.

## Move a test

- Add the new test and remove the old one in the same pull request, and list in the description where each removed behavior is now proved.
- Prove at the new layer everything the old test proved, including exact error codes, before removing it.
- Move the `requirement` metadata and keep the `[#123]` title prefix with the behavior.
- Do not change an approved screenshot in the same pull request.

Existing tests that do not follow this standard move step by step. New tests follow it from the start.
