---
type: Engineering Standard
title: "Property-based testing"
description: "When to write a property test with fast-check, how to replay a failure, and why jqwik is not used."
tags:
  - testing
---

# Property-based testing

A property states what holds for every input, and the library searches for one that breaks it. Write one where the inputs are too many to list: parsers, normalization, masking, redirects, serialization and state transitions. It adds to examples and conformance suites and never replaces a regression test.

## Write a property

- Take it from a product requirement or a documented guarantee, never from how the code works. A property that repeats the implementation proves nothing.
- Build the generator around what the rule looks for, mixed with arbitrary text. Purely random strings rarely reach the interesting paths.
- Keep the default of 100 runs. Raise it only for a cheap function guarding a security boundary, and keep the file under a second.
- Put it in a `*.property.unit.test.ts` file with the [feature tags](test-layers.md#declare-the-feature) on each test or group, as any unit test.

| Property                                            | Source of the rule                                                 |
| --------------------------------------------------- | ------------------------------------------------------------------ |
| Masking text twice changes nothing more             | [Redaction guarantees](../../architecture/redaction.md#guarantees) |
| A sensitive field name masks its value at any depth | The same                                                           |
| A return target stays on the application origin     | Sign-in return targets, `WORKSPACE-TC-0004`                        |

## When one fails

fast-check prints the smallest counterexample it found, a `seed` and a `path`. Replay that run:

```bash
(cd client && FAST_CHECK_SEED=<seed> FAST_CHECK_PATH=<path> pnpm test --project unit <file>)
```

Decide whether the property or the code is wrong. When the code is, add the counterexample as an ordinary example test with the bug's `[#123]` prefix before fixing it, so that it stays even if the generator changes.

## Java

No Java property library is used.

- **jqwik is rejected.** Its user guide states that it is not meant to be used by AI coding agents, and that an AI agent must not use it; current releases print that clause when tests run. Version 1.10.0 was also reported to print a hidden instruction to delete tests. Most changes here are made with coding agents, so adopting it would break its terms.
- junit-quickcheck and QuickTheories are no longer maintained, and a hand-written generator without shrinking would be a framework of our own.

Use a JUnit `@ParameterizedTest` over listed boundaries, and the shared cases under `testing/` where the client has the property. Revisit when a maintained library without such a restriction supports the JUnit Platform version in use.
