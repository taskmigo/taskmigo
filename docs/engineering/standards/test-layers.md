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

| Layer              | Tool                                                      | Owns                                                                                                      | Does not own                                                       |
| ------------------ | --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Unit               | Vitest Node, JUnit                                        | Pure logic, data transformations and business rules                                                       | Anything that needs a browser, a Spring context or a database      |
| Server integration | JUnit with Testcontainers                                 | Database constraints, transactions, authorization, and HTTP status, error code and body                   | Every combination that a unit test already proves                  |
| Component          | Vitest Browser Mode in `client/packages/ui`               | States, keyboard, pointer, touch, focus and accessibility of `@taskmigo/ui`                               | API calls and business data                                        |
| Feature            | Vitest Browser Mode with a fake SDK in `client/hosts/web` | Forms, lists and dialogs of one feature: loading, failure, retry and preserved input                      | Behavior inside a shared component                                 |
| Visual             | Playwright on the production build with mock HTTP         | Approved screenshots, responsive layout and themes                                                        | Business flows, keyboard behavior, form values and request content |
| End-to-end         | Playwright on Kubernetes                                  | Critical journeys and real boundaries: sign-in, sessions, the BFF, persistence, several pods and recovery | Faked responses and every invalid input                            |

Accessibility is checked with axe-core at the component and feature layers, and supplemented by manual review.

Storybook belongs to the component layer. A story shows one state of a `@taskmigo/ui` component, and every story also runs as a test: it renders without an error and passes axe-core in Chromium. Keep behavior in a browser test beside the component, which runs in every supported engine. Use a `play` function only to reach the state that the story shows.

## Choose the layer

- **The test replaces the server response** to show what the screen does: it is a feature test. Keep it end-to-end only when it needs what the real server did, such as a Ticket that was saved although its response was lost.
- **The test only calls the API:** it is a server integration test. Keep it end-to-end only when it needs the deployed system, such as concurrent requests to several pods, or the BFF itself.
- **The test operates one shared component:** it is a component test, even if only one screen uses that component.
- **A visual test needs an interaction** to reach the state it captures: perform the interaction and wait for that state. Assert the outcome of the interaction in a component or feature test.

[Test traceability](test-traceability.md) owns requirement and issue metadata and the rules against duplicates. The [UI testing standard](../../design/README.md) owns screenshots and their approval, [server tests](../server/testing.md) the server conventions, and the [E2E guide](../../../e2e/README.md) the deployed suite.

## Browser compatibility

Only the component and feature layers run in the oldest supported versions of Chromium, Firefox and WebKit. Visual and end-to-end tests run in the current Chromium, so they do not show that an older browser works. The [browser support policy](../client/native-typescript.md#browser-support-policy) owns the versions and the CI jobs.

- **The behavior depends on the browser**, such as input, focus, navigation, Workers or CSS: prove it in a component or feature test, even when an end-to-end journey also passes through it.
- **An end-to-end test operates the screen:** its browser part moves to a component or feature test, never only to a server integration test. A server test proves nothing about the browser.
- **The behavior needs the production build or the deployed system in a browser**, such as sign-in redirects, cookies or the session: keep it end-to-end.

No layer runs the production build in the oldest supported browsers yet.

## Move a test

- Add the new test and remove the old one in the same pull request, and list in the description where each removed behavior is now proved.
- Prove at the new layer everything the old test proved, including exact error codes, before removing it.
- Move the `requirement` and `issue` metadata with the behavior.
- Do not change an approved screenshot in the same pull request.

Existing tests that do not follow this standard move step by step. New tests follow it from the start.
