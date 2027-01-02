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

## Run the tests of a feature first

While you change a feature, run its tests rather than the whole suite. [testing/features.json](../../../testing/features.json) names the features and what each holds. Pick every feature whose behavior the change can reach. The tags of each [test case](../../../testing/cases/README.md) show its features.

Run the [smoke set](../../../e2e/README.md#smoke-set) first when a deployed system is at hand, then the tests of the feature:

```bash
(cd e2e && pnpm test --grep @smoke)
(cd server && ./gradlew test -Pfeature=tickets)
(cd client && pnpm test --tags-filter=feature/tickets $(git grep --untracked -lw 'Features.Tickets' -- .))
(cd e2e && pnpm test --grep @feature/tickets)
(cd visual && pnpm verify --grep @feature/tickets)
```

For several features, name each one. The file list keeps Vitest from loading the other test files, and `--untracked` includes a test file that is not committed yet.

```bash
(cd server && ./gradlew test -Pfeature=tickets,ticket-types)
(cd client && pnpm test --tags-filter='feature/tickets || feature/ticket-types' \
  $(git grep --untracked -lw -e 'Features.Tickets' -e 'Features.TicketTypes' -- .))
(cd e2e && pnpm test --grep '@feature/(tickets|ticket-types)')
(cd visual && pnpm verify --grep '@feature/(tickets|ticket-types)')
```

Run the whole suite when the feature does not bound the change: shared code (the `platform`, `search` or `ui-kit` features, `server/modules/foundation`, the authorization engine), database migrations, dependencies, build or test configuration, or deployment. When in doubt, run it. CI runs every suite whatever you ran locally.

### Declare the feature

A test declares one or more features: every one whose change should run it, and all features of each [test case](test-traceability.md#test-case-traceability) that it proves. A filter selects a test that has any of the filtered features. The `Traceability` job reads the tags from each runner and rejects a test without them.

| Framework  | Declaration                                                                             |
| ---------- | --------------------------------------------------------------------------------------- |
| JUnit 5    | `@Tag("feature/tickets")` on the top-level test class, once for each feature            |
| Vitest     | `{ tags: [Features.Tickets] }` on `describe()` or `test()`                              |
| Playwright | `{ tag: "@feature/tickets" }` on `test.describe()` or `test()`, or an array for several |

Vitest tags go on the test or group itself, features first, as the constants of [`client/test/tags.ts`](../../../client/test/tags.ts), so that a misspelled tag does not type check. Never use `@module-tag`: it tags every test of a file at once, so it hides which test needs a tag, and client lint rejects it.

Tests of the tooling that Node runs (`*.test.mjs`, and in `visual/` the `*.test.ts` files outside `visual/screens/`), Storybook stories and discovery fixtures declare no feature. Run them by their directory or project.

A new feature needs an entry in `testing/features.json`, and in `Features` once a Vitest test declares it. No name may start another one, so that a filter selects exactly one feature.

## Choose the layer

- **The test replaces the server response** to show what the screen does: it is a browser test. Keep it end-to-end only when it needs what the real server did, such as a Ticket that was saved although its response was lost.
- **The test only calls the API:** it is an integration test. Keep it end-to-end only when it needs the deployed system, such as concurrent requests to several pods, or the BFF itself.
- **The test operates one shared component:** write it beside that component, even if only one screen uses it.
- **A visual test needs an interaction** to reach the state it captures: perform the interaction and wait for that state. Assert the outcome of the interaction in a browser test.

### Browser profiles

The browser layer runs each engine with a mouse (`chromium-fine`, `firefox-fine`, `webkit-fine`) and with touch (`chromium-touch`, `firefox-touch`, `webkit-touch`), in the modern and the oldest supported versions. The tags of a test say which of them run it:

| Tag             | Runs on   | For a test of                                                                                               |
| --------------- | --------- | ----------------------------------------------------------------------------------------------------------- |
| `browser:fine`  | `*-fine`  | What the application shows, sends and keeps: rules, permissions, journeys, keyboard, hover and wide screens |
| `browser:touch` | `*-touch` | What exists only with touch or on a small screen: taps and gestures, coarse-pointer sizes, narrow layouts   |
| both            | both      | One observation that has to be made with both                                                               |

Write each test for one profile, so that it runs once in each engine. When a behaviour can fail in one way with a mouse and in another with touch, write a test for each, as Quality Control writes a [case](../../../testing/cases/README.md#schema) for each. A test carries both tags only when two tests would repeat each other.

Every test that a browser runs declares a profile, after its features, as `Browsers.Fine` or `Browsers.Touch` of [`client/test/tags.ts`](../../../client/test/tags.ts), on the test or on a group whose tests all share it:

```ts
test("the organizations stay reachable on a small screen", { tags: [Features.Organizations, Browsers.Touch] }, fn);
describe("saving", { tags: [Features.General, Browsers.Fine] }, () => {});
```

- A test has the tags of its groups too, so a group whose tests differ declares no profile.
- A test of a browser case declares the profiles of that case. The `Traceability` job rejects a browser test without a profile, and one whose profiles differ from its case.
- A pull request runs every profile on every file, in the oldest supported versions only. A push to `next` runs the current versions as well.
- A profile reports the tests of the other one as skipped.
- Playwright cannot emulate a mobile page in Firefox, so `firefox-touch` only has a touch screen.
- A `--tags-filter` on the command line narrows the selection further.

#### Profiles of a case

A `@browser` [case](../../../testing/cases/README.md#schema) names the profile of its test, by the table above. Accessibility, focus and behavior that does not depend on the pointer or the screen size belong to `@browser:fine`.

- **Design both sides:** for every requirement with an interface, ask what a person with a mouse and a person with a finger on a small screen can each lose.
- **Check touch:** every action is reachable without hover or keyboard, targets are large enough to tap, the compact layout shows the same information and actions, drawers and sheets open, close and give focus back, nothing forces horizontal scrolling, and what a tap reveals stays readable. The [design system](../../../DESIGN.md) owns sizes and compact behavior. Write a touch case where this can fail on its own, and leave how a layout looks to the visual layer.
- **One behaviour, two ways to fail:** write a case for each profile, and say in each title what is particular to it, such as "on a narrow screen" or "with touch". The existing case keeps its ID and one profile, and the other takes a new ID.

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
