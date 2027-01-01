---
type: Engineering Standard
title: "Test determinism and concurrency"
description: "Which tests may run concurrently, what they may share, and how order dependence is found and reproduced."
tags:
  - testing
---

# Test determinism and concurrency

A result must not depend on the order of tests, on the machine or on another run. A test that needs another test to run first, or leaves work behind, is a defect of that test, fixed rather than retried.

## What runs concurrently

| Layer or suite         | Concurrency                                       | Shared state that limits it                                                                      |
| ---------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Client `unit`, `color` | Files in parallel                                 | None                                                                                             |
| Client `browser`       | Files in parallel, projects by `--maxWorkers`     | One page for each worker; history, viewport, pointer and storage of the page                     |
| Client `integration`   | One file at a time                                | One Redis server that some tests pause                                                           |
| Server                 | One test JVM, one class at a time, in each module | One PostgreSQL container whose database each test resets; do not enable JUnit parallel execution |
| End-to-end             | Two workers; no two suites against one database   | The deployed system; fixtures name data after their worker                                       |
| Visual                 | Three workers in CI                               | Synthetic fixtures, read only                                                                    |

Isolating the serialized suites would need a Redis or PostgreSQL server for each worker. The client integration project takes 26 seconds and the server tests are already split across two jobs, so the cost is not justified yet. Revisit when measurements say otherwise. A test that verifies concurrent **product** behavior creates its own concurrency inside one test and is not affected.

## Rules

- Wait for the state, never for time: `expect.poll`, locator assertions, latches and awaited futures. A closing dialog or an old value can already satisfy an assertion, so first wait for the change that shows the action happened.
- Finish every action that a test starts, including history traversals and timers.
- Restore what outlives a test: viewport, pointer, history, storage, time zone, locale, system properties and static fields.
- Do not rely on state that another test class initialized, such as a static metamodel or a cache.

## Find and reproduce order dependence

The [`Test determinism`](../../../.github/workflows/test-determinism.yaml) workflow runs weekly in a random order and prints its seed.

```bash
(cd client && pnpm test --project unit --project chromium-fine --project chromium-touch --sequence.shuffle --sequence.seed=<seed>)
(cd server && ./gradlew test -I ../.github/ci/random-order.init.gradle -Dseed=<seed>)
```

Running the same seed again gives the same order. Then run the failing file or class alone, and with its predecessor, to find what leaks.

## Found by #862

| Dependence                                                                                                          | Fix                                                      |
| ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `TicketQuerySchemaUnitTest` read a JPA metamodel that only another class's Hibernate boot had filled                | The class fills it itself                                |
| An unsaved-changes browser test ended while its second history traversal was pending, and the next test received it | It waits for the first dialog to close before going back |
| A Markdown editor browser test left the viewport at 390 pixels, and the keyboard choice of a command then failed    | The file restores the viewport after each test           |
