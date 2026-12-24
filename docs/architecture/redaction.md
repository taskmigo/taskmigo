---
type: Architecture
title: "Redaction"
description: "Shared rules that mask sensitive data before it is stored or sent."
tags:
  - architecture
  - security
  - privacy
---

# Redaction

Every feature that stores or sends data it did not create, such as history, logs and telemetry, masks it first with the shared rules. Do not write another list of sensitive names or patterns.

| Part      | Source                                                                                                                                                                                               |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rules     | [`redaction-rules.json`](../../client/packages/foundation/src/node/redaction-rules.json), the only copy                                                                                              |
| Server    | [`Redaction`](../../server/modules/foundation/redaction/src/main/java/io/taskmigo/foundation/redaction/Redaction.java); the build packages the rule file                                             |
| Client    | [`@taskmigo/foundation/node/redaction`](../../client/packages/foundation/src/node/redaction.ts), for Node.js only                                                                                    |
| Collector | A section of [`collector.yaml`](../../deploy/diagnostics/collector.yaml) that [`collector-redaction.mjs`](../../e2e/diagnostics/collector-redaction.mjs) generates; a diagnostics test compares them |
| Cases     | [`testing/redaction/cases.json`](../../testing/redaction/cases.json), run by the server and the client                                                                                               |

## Guarantees

- **Names first, then content.** A password, token, session, email or phone field is masked whatever it holds. Remaining text is scanned for credentials and email addresses.
- **Undeclared data is masked.** Headers, cookies, URL parameters and value kinds are readable only when the rules declare them safe. Cookies keep their names, never their values.
- **Errors mask everything.** A value that cannot be inspected becomes `[masked:error]` or `[masked:undeclared]`.
- **A mask names its type**, for example `[masked:token]`. Free text declared as such keeps its length: `[masked:text:24]`. Masking twice changes nothing, so several layers can run on the same data.

The scan finds known shapes only. Declare the kind of a value whenever it is known instead of relying on the scan.

## Change the rules

1. Edit the rule file. Patterns run in RE2 on the server and in the Collector and as regular expressions in JavaScript, so use no lookaround and no backreferences, and bound the repetition of groups.
2. Add a case to `cases.json`.
3. Run `node diagnostics/collector-redaction.mjs` in `e2e/`.
