---
type: Architecture
title: "Kernel-based modular architecture"
description: "Document-scoped Worker execution and versioned SDK communication over native MessageChannel."
tags:
  - architecture
  - modularity
  - protocol
---

# Kernel-based modular architecture

Taskmigo is one web application with statically integrated business modules. Its client execution architecture separates feature presentation from Kernel operations through a typed SDK and a dedicated Worker.

Three invariants define this boundary: the Worker belongs to the browser document, not an authenticated connection; the host owns transport and features consume capabilities; the backend owns identity, authorization and mutation outcomes. Separate frontend deployments, iframes, app installation and per-app permissions are not required. This document describes the Kernel path, not individual feature behavior.

## Architecture

```mermaid
flowchart TB
    subgraph browser["Browser document"]
        subgraph mainThread["Main thread"]
            host["Web host"]
            feature["Business features"] --> adapter["React adapter"] --> sdk["SDK"]
            host -->|Owns connection| sdk
        end
        subgraph workerRealm["Dedicated Worker"]
            control["Worker connection manager"] -->|Attach or close| dispatcher["Kernel dispatcher"]
            dispatcher --> modules["Domain modules"] --> httpClient["HTTP client"]
        end
        host -->|Worker control| control
        sdk <-->|MessageChannel| dispatcher
    end
    subgraph serverSide["Server"]
        bff["Same-origin BFF"] --> backend["Backend"]
    end
    httpClient -->|HTTP| bff
```

Arrows show communication or invocation, except the explicitly labeled ownership edge. Worker control manages ports; MessageChannel carries requests, replies, cancellation and termination events. Protocol is the shared wire contract, not an additional runtime component. The backend for frontend (BFF) handles browser sessions and forwards authorized requests.

| Owner                                                               | Responsibility                                                          | Lifetime         |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------- | ---------------- |
| [Web host](../../client/hosts/web/src/internal/runtime/connection/) | Create the Worker and manage connections                                | Document         |
| [SDK](../../client/packages/sdk/src/create-sdk.ts)                  | Infer public operations, correlate requests and enforce local deadlines | Connection       |
| [React adapter](../../client/packages/sdk-react/src/)               | Expose the same host-owned SDK                                          | Provider         |
| [Protocol](../../client/packages/protocol/src/)                     | Define operation schemas, versions and wire limits                      | Shared contract  |
| [Kernel](../../client/packages/kernel/src/kernel.ts)                | Compose domain modules and attach dispatchers                           | Connection       |
| [HTTP client](../../client/packages/kernel/src/transport/http/)     | Apply shared stateless HTTP policy                                      | Worker realm     |
| Active handler                                                      | Execute work and retain capacity                                        | Until settlement |

## Boundaries

- SDK and Kernel depend on Protocol, not one another in production. The React adapter depends on SDK; reusable packages use public exports. The web host owns composition and the Worker entry.
- Features receive a frozen SDK API, not the connection's close or termination controls. The React adapter owns neither transport nor server or form state.
- Kernel modules select BFF paths and response schemas. Features cannot pass arbitrary HTTP paths or headers through the SDK.
- Both peers validate incoming schemas and enforce exact Protocol version matching. Bounded plain-data payloads have structural, depth and node-count limits. Duplicate active IDs cannot replace the original request; service and method names are validated.
- Browser cloning precedes receiver validation. Protocol validation and Worker isolation provide neither authorization, replay prevention nor a security sandbox against same-origin code or XSS.

See [wire messages](../../client/packages/protocol/src/transport/message.ts), [payload limits](../../client/packages/protocol/src/transport/limits.ts) and [service definitions](../../client/packages/protocol/src/define-service.ts).

### Contract extensibility

[Protocol contracts](../../client/packages/protocol/src/contracts/) are composed explicitly; no-input operations use a strict empty wire object. Kernel implements typed contracts and registers only declared own callables or direct class methods, preserving the receiver and rejecting accessors or ancestor methods. The SDK infers operations without per-operation wrappers, code generation or transport changes. This invariant applies to every consumer.

The [Kernel module registry](../../client/packages/kernel/src/kernel.ts) composes the business operations. Browser feature queries and mutations use the inferred SDK; the host retains query and form state. Feature components own query keys, SDK operations and typed table columns. Shared table presentation has no business or Protocol dependencies; the Shadcn Data Table composition uses native TanStack Table manual pagination with feature-owned server queries. Features use TanStack Query directly; the [authenticated Query Client](../../client/hosts/web/src/internal/runtime/query/query-client.ts) handles query and mutation failures at cache level. The host's session recovery deduplicates concurrent 401 errors and also handles SDK calls outside TanStack Query. The [Ticket Fields module](../../client/packages/kernel/src/modules/ticket-fields/ticket-fields.ts) and [feature queries](../../client/hosts/web/src/features/ticketing/ticket-fields/ticket-field-queries.ts) illustrate the extension pattern. Feature behavior remains outside this document's scope.

Workspace access discovery uses a [closed destination contract](../../client/packages/protocol/src/contracts/workspace.ts). Each probe occupies its own operation slot and selects a fixed authorized BFF route inside the Kernel; the SDK receives only its outcome. Navigation visibility is not authorization. Ticket list and mutation acknowledgement schemas omit unused custom-field content, while detail operations retain the historical Template and values subject to the existing bounded payload policy. The [client lint guard](../../client/.oxlintrc.json) and its [negative CI probes](../../.github/workflows/client.yaml) reject direct HTTP in browser feature, route and shared/runtime helper code (the pre-existing account-language bootstrap is a narrow exception), and Kernel imports in business consumers; this is an engineering dependency guard, not a security sandbox.

## Runtime behavior

### Connection lifecycle

```mermaid
sequenceDiagram
    participant Host as Web host
    participant SDK as SDK connection
    participant Worker as Document Worker
    participant Kernel as Kernel dispatcher
    Host->>Worker: Start or reuse after mount
    Host->>SDK: Create fresh channel
    Host->>Worker: Transfer port
    Worker->>Kernel: Attach modules and dispatcher
    SDK->>Kernel: runtime.ping
    Kernel-->>SDK: Ready
    SDK-->>Host: Publish SDK
    Host->>SDK: Close connection
    SDK->>Kernel: Signal disconnect
    Host->>Worker: Disconnect port
    Note over Worker,Kernel: Worker survives and issued writes may settle
```

The Worker starts after mount, never during server rendering or React render. Readiness is a synchronous, I/O-free Kernel operation. Reconnect creates a new SDK, port, dispatcher and module instances in the same Worker; old replies cannot satisfy new requests. Disconnect does not await a shutdown acknowledgement.

Unsubscription resets the host snapshot. Worker errors invalidate the Worker owner and close affected SDKs; a later connection can create a replacement. Silent peer loss may only be detected by a request deadline. Reload or tab close destroys the execution realm.

See [Worker ownership](../../client/hosts/web/src/internal/runtime/connection/document-worker.ts), [connection startup](../../client/hosts/web/src/internal/runtime/connection/worker-connection.ts) and [host connection state](../../client/hosts/web/src/internal/runtime/connection/connection.ts).

### Cancellation and capacity

| Event                                   | GET                 | Already-dispatched write |
| --------------------------------------- | ------------------- | ------------------------ |
| Cancel before HTTP dispatch             | Not sent            | Not sent                 |
| Cancellation, SDK timeout or disconnect | Abort cooperatively | Continue independently   |
| Kernel execution deadline               | Abort cooperatively | Continue independently   |
| Document destruction or Worker failure  | May be interrupted  | May be interrupted       |

The SDK rejects cancelled calls locally and ignores late replies. Remote signaling is best effort. The HTTP client checks cancellation at the native fetch boundary and forwards the operation signal to GET and explicitly read-only POST operations; HTTP has no automatic retries or independent timeout.

**A timeout or disconnect does not prove that a mutation failed or rolled back.** Check the backend outcome before retrying. Features own query cancellation and cache updates after confirmed writes.

Pending SDK calls and active handlers are bounded per connection. Attached dispatchers also share a realm-wide business budget. Readiness bypasses only the shared budget; saturation returns `RESOURCE_LIMIT`. Cancelled and disconnected handlers retain slots until settlement. Indefinitely hanging writes can prevent recovery.

Kernel close stops dispatch and signals cancellation. Explicit shutdown additionally awaits settlement; the caller owns any upper bound. Neither operation terminates the Worker.

See [SDK transport](../../client/packages/sdk/src/transport/client.ts), [dispatcher](../../client/packages/kernel/src/transport/dispatcher.ts) and [HTTP policy](../../client/packages/kernel/src/transport/http/http-client.ts).

### Session lifecycle

A backend 401 result from a business operation is mapped to a status-bearing host error; session recovery closes the SDK, clears query state and navigates to sign-in. Logout closes the SDK and clears query state while keeping the native POST form mounted through submission. Back-forward cache restoration closes the connection, clears query state and reloads the document.

The BFF binds a sealed session to a per-login marker. Login creates both, renewal updates only the sealed session, and logout expires both at the configured cookie path. Late renewal cannot recreate a missing marker or authenticate a different login generation. The marker lifetime is an absolute browser-login boundary. Old cookies without the marker require sign-in; a late response can invalidate a newer login. This provisional mitigation neither revokes tokens nor coordinates tabs. See [#514](https://github.com/taskmigo/taskmigo/issues/514).

Source owners: [session storage](../../client/hosts/web/src/internal/server/auth/browser-sessions.ts), [session configuration](../../client/hosts/web/src/internal/server/auth/runtime.ts), [logout form](../../client/hosts/web/src/internal/runtime/session/SignOutForm.tsx) and [query lifecycle](../../client/hosts/web/src/internal/runtime/query/QueryProvider.tsx).

### Local language sessions

```mermaid
flowchart TB
    editor["CodeMirror editor"] --> sdk["SDK language operations"]
    subgraph parent["Document Kernel Worker"]
        sessions["Connection-owned sessions"]
        http["BFF transport"]
    end
    sdk <-->|"Bounded SDK requests"| sessions
    sessions <-->|"Session MessagePort and LSP"| child["Nested language Worker"]
    sdk -->|"Schema and analysis"| http
    http --> backend["Authorized backend Query Schema"]
```

The host injects the child Worker factory into Kernel using a static Next.js asset URL. Kernel starts the child on the first session and shares it across connection-owned sessions. Each session has its own MessagePort, document URI, draft version and schema. The child receives field capabilities and source snapshots through LSP. Authentication and HTTP remain in the existing Kernel and BFF path.

The [session contract](../../client/packages/protocol/src/contracts/language-session.ts) validates each bounded JSON-RPC message. SDK send and cancellable receive calls carry LSP within the existing plain-data transport. A receive waits for one message or returns an empty result after its deadline. The [Kernel owner](../../client/packages/kernel/src/modules/language/local-language-worker.ts) bounds session count and buffering, closes a connection's sessions on disconnect and resets the child on a worker-wide error or startup timeout with no remaining sessions. A timed-out startup closes only its own session while other sessions remain active. Session IDs use cryptographically random UUID v4 values without requiring the secure-context randomUUID API. A subsequent session can start a fresh child. Document teardown ends both Worker realms.

The child uses UTF-16 full synchronization and the generated ANTLR parser. Diagnostics include a document version, and the editor drops reports for an older version. A parser resource limit leaves syntax unverified. The authorized schema endpoint returns an effective field list and deterministic revision without compiling a draft. Source changes can trigger authoritative analysis, while cursor movement only requests local completion. The editor enables Apply for an authoritative result matching the current source and schema revision. List execution independently validates the expression and authorizes the result.

[Browser integration](../../client/hosts/web/src/internal/runtime/connection/nested-language-worker.browser.test.tsx) exercises the real Kernel entry, nested Worker, session isolation and Unicode diagnostics. [Advanced search E2E](../../e2e/tests/ticket/advanced-search.spec.ts) exercises authorized schema, caret completion and server validation through the deployed route.

## Design decisions

| Choice                                               | Rationale                                                                           | Trade-off or limitation                             |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------- |
| Dedicated Worker rather than UI-thread execution     | Separate Kernel execution from rendering                                            | Adds message cloning and RPC overhead               |
| Document lifetime rather than connection lifetime    | Reconnect without destroying the execution realm                                    | Issued writes can outlive a connection              |
| Native MessageChannel and shared schemas             | Isolate connection traffic and derive SDK and handler contracts from one definition | Both peers must use the exact same Protocol version |
| GET-only abort after dispatch                        | Avoid treating local cancellation as rollback of a mutation                         | Writes can retain execution slots after timeout     |
| Framework Fast Refresh rather than custom Worker HMR | Avoid a second synchronization mechanism                                            | Reload after Worker or Kernel changes when needed   |

The modular communication design and off-thread execution intent are recorded in [#503](https://github.com/taskmigo/taskmigo/issues/503) and [#510](https://github.com/taskmigo/taskmigo/issues/510). The table explains current design consequences; it does not claim that every alternative was historically evaluated. Compare startup, round-trip latency, main-thread long tasks and memory before claiming a performance improvement.

The Worker entry stays in the web host with an explicit relative asset URL for bundler discovery. See [repository navigation](repository-navigation.md) and [Native TypeScript](../engineering/client/native-typescript.md) for package boundaries and imports.

## Verification and source references

| Test owner                                                                                         | Invariant                                                                                  |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| [Kernel communication](../../client/packages/kernel/src/communication.test.ts)                     | Schema and version validation, correlation, deadlines, cancellation and capacity retention |
| [Type contracts](../../client/packages/kernel/src/communication.types.test.ts)                     | SDK inference and handler compatibility                                                    |
| [Host browser](../../client/hosts/web/src/internal/runtime/connection/connection.browser.test.tsx) | Readiness, independent connections, same-Worker reconnect and failure replacement          |
| [HTTP](../../client/packages/kernel/src/transport/http/http-client.test.ts)                        | Native dispatch, schema parsing and GET-only abort                                         |
| [Authentication runtime](../../client/hosts/web/src/internal/server/auth/runtime.test.ts)          | Session response ordering and generation matching                                          |

[Resource reads](../../client/packages/kernel/src/modules/system/resource-reads.test.ts), [Ticketing](../../client/packages/kernel/src/modules/ticketing/ticketing.test.ts), and [workspace probes](../../client/packages/kernel/src/modules/workspace/workspace.test.ts) cover domain paths, status, projection and mutation payloads through the native channel. Typechecking, SDK editor-completion checks, production builds and deployed browser flows complement these tests. Test definitions identify verification owners, not a passing execution result.
