---
type: Architecture
title: "Audit attribution"
description: "Audit actor, executor, cause and mutation ownership."
tags:
  - audit
  - architecture
---

# Audit attribution

Audit is a cross-cutting server capability. It records the responsible actor rather than the application executing the operation. The mutation owner determines whether state changed; Audit owns provenance and synchronous append. This boundary is independent of the business feature.

## Architecture

```mermaid
flowchart TB
    entry["Trusted execution entry"] --> context["Immutable audit context"]
    subgraph transaction["Caller-owned mutation transaction"]
        usecase["Application mutation"] --> recorder["Audit recorder"]
        recorder --> append["Audit append"] --> store["Audit persistence"]
    end
    entry --> usecase
    context -->|Responsible actor| recorder
```

The arrows show runtime interaction and provenance. Web, Worker and Migration can establish the same audit context; the record itself grants no permission.

## Boundaries

### Core contract

| Concept   | Owner and invariant                                                                                        |
| --------- | ---------------------------------------------------------------------------------------------------------- |
| Actor     | Authenticated User or explicit logical SYSTEM identity selected at a trusted boundary                      |
| Executor  | Application executing the operation, distinct from actor identity                                          |
| Cause     | Typed origin and reference, never credentials or PII                                                       |
| Operation | Explicit create, update or delete classification, not inferred from a diff                                 |
| Mutation  | Determines whether the aggregate actually changed; records once for a change and never for unchanged state |
| Recorder  | Resolves actor, evaluates lazy diff and appends synchronously in the mutation transaction                  |

SYSTEM actors are stable UUID-derived logical principals, not User rows, credentials or authorization grants. Independent system operations use distinct actor names; Worker execution alone does not imply a SYSTEM actor. The Web entry establishes User context after authentication from trusted identity and request provenance. Never accept a client-supplied SYSTEM principal.

Use real resource identifiers, including textual IDs, without inventing UUIDs. Sensitive values must never reach audit storage. Missing context fails an enabled recorder and rolls back the mutation; explicitly disabled audit uses an injected no-op recorder and does not evaluate the diff. Do not use context-presence checks to skip required recording.

See [AuditRecorder](../../server/modules/audit/src/main/java/io/taskmigo/audit/application/record/AuditRecorder.java), [recorder implementation](../../server/modules/audit/src/main/java/io/taskmigo/audit/application/DefaultAuditRecorder.java) and [append transaction](../../server/modules/audit/src/main/java/io/taskmigo/audit/application/DefaultAuditAppendService.java).

## Runtime behavior

### Synchronous mutation

The trusted entry binds immutable provenance. The application performs authorization and its mutation, then calls the recorder only for a changed aggregate. The append participates in the caller transaction with mandatory propagation. An append failure aborts the mutation; recording after commit violates this guarantee.

### In-process asynchronous tasks

[AuditContexts](../../server/modules/audit/src/main/java/io/taskmigo/audit/context/AuditContexts.java) uses lexical ScopedValue bindings. General executors do not inherit the submitting thread's context. Capture at submission using its callable or runnable helpers; prior bindings are restored even after exceptions. When execution moves to another application or cause, preserve the initiating actor and explicitly set receiving provenance. These helpers are in-process only.

### Durable background jobs

For durable background execution, the producer must persist immutable attribution in trusted job metadata. The receiver must validate metadata provenance and integrity before decoding it, retain the initiating actor, declare the receiving executor and cause, and check current authorization independently. The versioned [AuditContextCodec](../../server/modules/audit/src/main/java/io/taskmigo/audit/context/AuditContextCodec.java) is serialization, not a signature or authentication protocol. Never decode untrusted API input as authorization to become a SYSTEM actor or assume thread-local state crosses a queue.

## Design decisions

| Choice                       | Design consequence                                                                     |
| ---------------------------- | -------------------------------------------------------------------------------------- |
| Actor separate from executor | Background execution preserves initiating responsibility                               |
| Lexical in-process context   | Prior provenance is restored automatically; executor handoff requires explicit capture |
| Synchronous mandatory append | Mutation and audit share rollback; independent post-commit recording is not equivalent |

## Verification and source references

- [Recorder tests](../../server/modules/audit/src/test/java/io/taskmigo/audit/application/DefaultAuditRecorderUnitTest.java): provenance, lazy changes and real IDs.
- [Context tests](../../server/modules/audit/src/test/java/io/taskmigo/audit/context/AuditContextsUnitTest.java) and [codec tests](../../server/modules/audit/src/test/java/io/taskmigo/audit/context/AuditContextCodecUnitTest.java): lexical binding, explicit capture and durable metadata.
- [Audit transaction integration](../../server/apps/web/src/test/java/io/taskmigo/web/AuditTransactionIntegrationTest.java): mutation transaction participation.
- [Server architecture](../../server/ARCHITECTURE.md): cross-context ownership and transaction model.

Source and test definitions identify the implemented boundary; execution evidence must match the reviewed revision.
