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

Taskmigo is one web application with statically integrated business modules. A dedicated browser Worker separates
execution from the UI, while the SDK provides a typed interface to Kernel capabilities. The backend remains the
authority for identity, authorization and business outcomes.

Independent frontend deployments, iframes, app installation and per-app permissions are not prerequisites. The currently registered business capability is Ticket Fields; other resources retain their existing BFF adapters.

## Architecture

```mermaid
flowchart TB
    subgraph Browser["Browser document"]
        subgraph Main["Main thread"]
            Feature["Business features"] --> React["React SDK adapter"] --> SDK["SDK"]
        end
        subgraph Worker["Dedicated Worker"]
            Dispatcher["Kernel dispatcher"] --> Modules["Domain modules"] --> HTTP["HTTP client"]
        end
        SDK <-->|MessageChannel| Dispatcher
    end
    subgraph Server["Server"]
        BFF["Same-origin BFF"] --> Backend["Backend"]
    end
    HTTP -->|HTTP| BFF
```

The dispatcher invokes domain modules; their HTTP client calls the backend through the same-origin backend for frontend
(BFF). Protocol defines the shared wire contract, not a runtime intermediary.

| Owner | Responsibility | Lifetime |
| --- | --- | --- |
| [Web host](../../client/hosts/web/src/internal/runtime/connection/) | Own Worker and authenticated connections | Document |
| [SDK](../../client/packages/sdk/src/create-sdk.ts) | Typed calls, correlation and local deadlines | Connection |
| [React adapter](../../client/packages/sdk-react/src/) | Expose the host-owned SDK; no transport or server state ownership | Provider |
| [Protocol](../../client/packages/protocol/src/) | Versioned schemas and wire limits | Shared contract |
| [Kernel](../../client/packages/kernel/src/kernel.ts) | Compose modules and attach dispatchers | Connection |
| [HTTP client](../../client/packages/kernel/src/transport/http/) | Stateless request and response policy | Worker realm |
| [Active handler](../../client/packages/kernel/src/transport/dispatcher.ts) | Execute an operation and retain capacity | Until settlement |

## Boundaries

Features receive the immutable SDK API, not the host-owned connection controls. The host owns Worker startup, ports
and teardown. Business messages use Protocol; the separate host control channel attaches and disconnects ports.

Kernel modules own BFF paths and response schemas. Features cannot pass arbitrary HTTP paths or headers through
the SDK. The BFF owns browser-session handling; backend authorization still applies to every operation.

For dependency direction and package placement, see [repository navigation](repository-navigation.md) and
[Native TypeScript](../engineering/client/native-typescript.md). The Worker entry stays in the host and its asset URL
is explicitly relative for bundler discovery; reusable packages communicate through public exports.

## Runtime behavior

### Connection lifecycle

```mermaid
sequenceDiagram
    participant Host as Web host
    participant Worker as Document Worker
    participant SDK as Connection SDK
    participant Kernel as Connection dispatcher

    Host->>Worker: Start or reuse after mount
    Host->>SDK: Create fresh channel
    Host->>Worker: Transfer MessagePort
    Worker->>Kernel: Attach dispatcher and modules
    SDK->>Kernel: runtime.ping
    Kernel-->>SDK: Ready
    SDK-->>Host: Publish ready SDK
    Host->>SDK: Disconnect
    SDK->>Kernel: Signal disconnect
    Host->>Worker: Disconnect port via control channel
    Note over Worker,Kernel: Worker survives and issued writes may settle
    Host->>SDK: Create new SDK and channel on reconnect
    Host->>Worker: Transfer fresh port
    Worker->>Kernel: Attach new dispatcher
    SDK->>Kernel: runtime.ping
    Kernel-->>SDK: Ready
    SDK-->>Host: Publish ready SDK
```

The Worker starts after mount, never during server rendering or React render. The host publishes an SDK only after
readiness succeeds; the readiness probe performs no I/O. Each connection has its own correlation state, so new
connections cannot consume old responses.

Disconnect neither terminates the Worker nor waits for a shutdown acknowledgement. Unsubscription resets the
host snapshot. Worker errors close affected connections and allow subsequent connections to create a replacement;
silent peer loss may only be detected by a request deadline. A document reload or tab close ends the execution realm.

Normal framework Fast Refresh is used for host code. Reload the document after Worker or Kernel changes when
needed; no custom HMR synchronization is maintained.

See [Worker ownership](../../client/hosts/web/src/internal/runtime/connection/document-worker.ts),
[connection startup](../../client/hosts/web/src/internal/runtime/connection/worker-connection.ts) and
[host connection state](../../client/hosts/web/src/internal/runtime/connection/connection.ts).

### Cancellation and capacity

| Event | GET | Already-dispatched write |
| --- | --- | --- |
| Cancel before HTTP dispatch | Not sent | Not sent |
| Operation cancellation, SDK timeout or disconnect | Abort cooperatively | May complete |
| Kernel execution deadline | Abort cooperatively | May complete |
| Document destruction or Worker failure | May be interrupted | May be interrupted |

Cancellation rejects the local operation and signals the handler; remote signaling is best effort and late replies
are ignored. The HTTP client checks cancellation again at the native fetch boundary and attaches the operation signal
only to GET. It does not automatically retry or impose an independent HTTP timeout.

Neither SDK timeout nor Kernel deadline proves that a write failed or was rolled back. Check the authoritative
outcome before retrying an uncertain mutation. The feature owns query cancellation and cache updates after confirmed writes.

Pending SDK calls and active handlers are bounded per connection. Attached dispatchers share a realm-wide business
execution budget; the synchronous readiness probe bypasses only that shared budget. Saturation returns
`RESOURCE_LIMIT`. Disconnected or cancelled handlers retain capacity until actual settlement. A hanging write may
therefore prevent recovery even though its caller has timed out.

Kernel close signals cancellation and stops dispatch. Explicit shutdown also awaits settlement; the caller owns any
upper time bound. Neither operation is equivalent to terminating the Worker.

See [SDK transport](../../client/packages/sdk/src/transport/client.ts),
[dispatcher](../../client/packages/kernel/src/transport/dispatcher.ts) and
[HTTP policy](../../client/packages/kernel/src/transport/http/http-client.ts) for exact options and limits.

### Session lifecycle and security

Both peers enforce the exact Protocol version, validate their incoming schemas and bound plain-data payloads;
duplicate active request IDs cannot replace the original operation. Structural limits include depth and node count,
not exact structured-clone byte counts; browser cloning precedes receiver validation. See [wire messages](../../client/packages/protocol/src/transport/message.ts)
and [payload limits](../../client/packages/protocol/src/transport/limits.ts). The Worker is an execution boundary, not a sandbox against same-origin code or XSS.
Protocol validation is neither authorization nor replay prevention.

Logout closes the SDK and clears the query cache without unmounting the native form before submission. Restoration
from the back-forward cache closes the connection, clears query state and reloads the document.

Browser sessions bind a sealed session to a per-login marker. Login creates both, renewal updates only the sealed
session, and logout expires both at the configured cookie path. Late renewal cannot restore a missing marker or
authenticate a different login generation. The marker's configured lifetime is an absolute browser-login boundary;
old cookies without a marker require sign-in, and a late response can invalidate a newer login. This does not revoke
tokens or coordinate tabs. [#514](https://github.com/taskmigo/taskmigo/issues/514) tracks deeper authentication work.

See [session storage](../../client/hosts/web/src/internal/server/auth/browser-sessions.ts),
[session configuration](../../client/hosts/web/src/internal/server/auth/runtime.ts),
[logout form](../../client/hosts/web/src/internal/runtime/session/SignOutForm.tsx) and
[query lifecycle](../../client/hosts/web/src/internal/runtime/query/QueryProvider.tsx).

## Extend a capability

1. Declare the operation schemas in [Protocol contracts](../../client/packages/protocol/src/contracts/) and include
   them in explicit composition. Omitted input means a strict empty wire object.
2. Implement the typed module and register it in [Kernel composition](../../client/packages/kernel/src/kernel.ts).
   Only declared own callable properties or direct class methods are eligible; registration preserves their receiver
   and rejects accessors or ancestor methods.
3. Call the inferred SDK operation from the feature. The React adapter exposes the same SDK instance; no per-operation
   wrapper is required.
4. Test input validation, handler behavior and applicable cancellation or failure cases across the native channel.

The [Ticket Fields module](../../client/packages/kernel/src/modules/ticket-fields/ticket-fields.ts) and
[its feature queries](../../client/hosts/web/src/features/ticketing/ticket-fields/ticket-field-queries.ts) illustrate
the complete boundary. Exact API signatures and defaults belong in the public source documentation.

## Verification and limitations

| Evidence owner | What to inspect |
| --- | --- |
| [Kernel communication tests](../../client/packages/kernel/src/communication.test.ts) | Schema/version validation, correlation, cancellation, deadlines and capacity retention |
| [Type contract tests](../../client/packages/kernel/src/communication.types.test.ts) | SDK inference and handler compatibility |
| [Host browser tests](../../client/hosts/web/src/internal/runtime/connection/connection.browser.test.tsx) | Readiness, independent connections, same-Worker reconnect and failure replacement |
| [HTTP tests](../../client/packages/kernel/src/transport/http/http-client.test.ts) | Native dispatch, response parsing and GET-only cancellation |
| [Authentication runtime tests](../../client/hosts/web/src/internal/server/auth/runtime.test.ts) | Session lifecycle and response ordering |

Typecheck, SDK editor-completion checks, production build and deployed integration tests complement these contracts.
Test definitions describe coverage, not a passing result at an arbitrary revision.

Worker isolation alone does not prove a performance improvement. Measure startup, round-trip latency, main-thread
long tasks and memory under representative operations before making that claim.
