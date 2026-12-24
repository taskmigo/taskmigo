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

Three invariants define this boundary: the Worker belongs to the browser document, not an authenticated connection; the host owns transport and features consume capabilities; the backend owns identity, authorization and mutation outcomes. Separate frontend deployments and iframes are not required. This document describes the Kernel path, not individual feature behavior.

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

### JSON-RPC binding

All Worker links carry [JSON-RPC 2.0](https://www.jsonrpc.org/specification) objects through structured clone. The business port uses a small adapter because the SDK already owns typed contracts, quotas and deadlines. The VS Code JSON-RPC stack stays on the LSP endpoint, where it also implements cancellation and language lifecycle. Using its connection on every port would still require the business admission checks, transfer validation and write lifetime policy.

For example, the readiness request and reply are two messages.

```json
{ "jsonrpc": "2.0", "id": "1", "method": "runtime.ping", "params": { "version": 2, "input": {} } }
```

```json
{ "jsonrpc": "2.0", "id": "1", "result": "ready" }
```

- The JSON-RPC version is fixed. The independent application revision in `params.version` must equal `contractVersion` on every call. Readiness checks this before the host publishes the SDK. IDs are bounded strings or safe integers scoped to one connection. SDK IDs are decimal strings. Missing IDs mean notifications. The dispatcher never answers a notification. Active duplicates cannot take over the original reply.
- Use JSON data only. Optional undefined object properties are omitted. Sparse arrays, undefined elements, cycles and non-finite numbers fail the payload check. A void result travels as `null` and becomes undefined only for a declared undefined output. A nullable schema retains null.
- Only `kernel.connect` and `language.open` transfer exactly one native port in `event.ports[0]`. The notification parameters identify the connection or session. Disposal and disconnect carry no ports. Unaccepted attachments are closed. The dedicated LSP port carries native LSP messages alongside `language.ready` and `language.consumed` notifications.
- On the business port a batch contains 1–16 entries. Check the entire structural budget before executing any member. Each operation uses ordinary connection and realm admission, with no waiting queue. The dispatcher collects replies by ID, bounds retained results, sends one array and suppresses empty replies. Empty arrays yield an invalid request. Oversized batches yield a single payload error with unknown ID. SDK methods issue individual calls.
- Standard errors are invalid request (-32600), method missing (-32601), invalid parameters (-32602) and internal failure (-32603). Structured clone has no JSON text parse stage. The SDK preserves its public INVALID_REQUEST classification for invalid arguments. Unsupported revision (-32001), capacity (-32002), payload (-32003), execution timeout (-32004) and cancellation (-32800) are extensions. HTTP failure status remains a business result.
- `$/cancelRequest` carries the original ID in parameters. The original call can receive a cancellation error. No acknowledgement is sent for the notification itself. `runtime.disconnect` and `runtime.terminated` end the connection from opposite sides. Host control also sends `kernel.disconnect` to release the connection map entry.

To add an operation, declare its input and output in a service with `defineService`, implement the matching module method and register the module in the composition. For example, a method named `count` with `{ output: z.number().int() }` in the tickets service exposes `sdk.tickets.count()`. The transport supplies the empty input and validates the returned integer. For a new push event, declare a strict notification schema in Protocol, add it to the receiving union and bind a typed, bounded subscription to the owning connection. Keep port access inside the transport.

### Debugging Worker calls

In a development tab, enable Verbose output in the DevTools Console, include Worker contexts and run the following before reloading.

```js
sessionStorage.setItem(
  "taskmigo.rpc",
  JSON.stringify({ level: "verbose", contexts: ["Main", "Kernel"], method: "tickets.*" }),
);
location.reload();
```

Filter the Console for `[rpc]`. Match Main send to Kernel receive by connection and ID, then inspect handler start, HTTP dispatch, response validation, settlement and the return direction. A reconnect may reuse an ID on a new connection. For LSP remove both filters and match the session UUID and LSP ID between Kernel and Language. The first failing phase distinguishes input, handler, HTTP and output failures. A timeout or cancellation does not confirm rollback. Check authoritative state before repeating a write.

Levels are `off` (default), `error`, `lifecycle`, `message` and `verbose` (including HTTP phases). The host propagates settings at connection and session creation. Import `@taskmigo/protocol/debug` as a namespace named `diagnostics`. Each instrumented module uses one local `const rpcDebug = process.env.NODE_ENV === "production" && process.env.TASKMIGO_RPC_DIAGNOSTICS !== "1" ? null : diagnostics` and optional calls such as `rpcDebug?.event(this, "ready")`. Turbopack eliminates the calls and their arguments with a local `null` literal. Using `undefined` or importing a shared conditional binding left event names in Worker chunks. The static import keeps Worker listener registration synchronous. In development, a shared weak map associates each live connection or session with its tracer. The Web build scans emitted browser, Worker and server JavaScript for RPC trace markers and fails if any remain. Only the CI integration image sets `TASKMIGO_RPC_DIAGNOSTICS=1`, which keeps the calls so [E2E diagnostics](../runbooks/ci/e2e-diagnostics.md) can turn them into spans; that build must contain the markers. Metadata excludes paths, bodies, headers, exception messages and stack URLs. Only a fixed readiness result can appear with `preview: true`. Remove the key with `sessionStorage.removeItem("taskmigo.rpc")` and reload to disable tracing.

### Migration measurements

A local comparison used the issue baseline 96e820fa and the implementation on top of ae088676. Vite 8.2.2 built the connection entry in ES library mode and its two Worker assets. Playwright Chromium 159 loaded these over loopback with tracing off. Times are samples from a shared machine and do not establish a speedup.

| Measurement                                                                              |    Before |     After |
| ---------------------------------------------------------------------------------------- | --------: | --------: |
| Connection entry, gzip                                                                   |  26.84 kB |  27.76 kB |
| Kernel asset, uncompressed                                                               | 125.98 kB | 129.20 kB |
| Language asset, uncompressed                                                             | 338.11 kB | 339.42 kB |
| Median create to ready, seven fresh Workers                                              |   46.0 ms |   38.3 ms |
| Median of seven 500-ping mean round trips                                                |  129.4 µs |   93.2 µs |
| Median change to diagnostics, 30 edits with 4096 leading spaces                          |    1.3 ms |    1.4 ms |
| Business port frames sent / received during initialize through first diagnostics         |     5 / 5 |     5 / 6 |
| Business port frames sent / received over 5.3 seconds idle including starting the reader |     3 / 3 |     0 / 0 |

The traffic probe counted MessagePort frames and acknowledged pushed diagnostics. Active counts depend on where acknowledgements land relative to the sampling boundary. A preliminary child bundle grew to 421.32 kB when it imported the business schema graph. Keeping control validation in the lightweight Worker entry removed most of that cost. These measurements do not isolate main-thread CPU or allocations.

### Contract extensibility

[Protocol contracts](../../client/packages/protocol/src/contracts/) are composed explicitly; no-input operations use a strict empty wire object. Kernel implements typed contracts and registers only declared own callables or direct class methods, preserving the receiver and rejecting accessors or ancestor methods. The SDK infers operations without per-operation wrappers, code generation or transport changes. This invariant applies to every consumer.

The [Kernel module registry](../../client/packages/kernel/src/kernel.ts) composes the business operations. Browser feature queries and mutations use the inferred SDK; the host retains query and form state. Feature components own query keys, SDK operations and typed table columns. Shared table presentation has no business or Protocol dependencies; the Shadcn Data Table composition uses native TanStack Table manual pagination with feature-owned server queries. Features use TanStack Query directly; the [authenticated Query Client](../../client/hosts/web/src/internal/runtime/query/query-client.ts) handles query and mutation failures at cache level. The host's session recovery deduplicates concurrent 401 errors and also handles SDK calls outside TanStack Query. The [Ticket Fields module](../../client/packages/kernel/src/modules/ticket-fields/ticket-fields.ts) illustrates the extension pattern. Feature behavior remains outside this document's scope.

Every workspace page except Overview, Settings, Account and the Statement playground belongs to an app. The [package of the app](../../server/apps/migration/src/main/resources/migration/reconciliation/apps) has a manifest with addresses, titles and navigation, one YAML file for each page, and its texts in each language. The Web host has one catch-all route for the pages of apps. A page file lists blocks: components of the [catalog](../../client/hosts/web/src/features/apps/Catalog.tsx) with their props. `$params.ticketId` refers to a parameter of the address, `$data.roles` to data (`operation: roles.list`, an SDK operation that the manifest declares) and `$t(roles.title)` to a text of the app.

Lists such as Roles are a heading and a table that the page file configures. A page about one record names its data under `record`; the page then waits for the record, takes its name, and gives it to blocks such as `DetailList`. A form lists its fields and starts an action: `call` names the operation, `input` takes values from `$form`, `onSuccess` opens another page of the app and `onError` has a message for each HTTP status. An empty value is not sent. With `onlyChanged`, a form that edits a record sends only what the user changed. The [Add person page](../../server/apps/migration/src/main/resources/migration/reconciliation/apps/people/pages/add-person.yaml) and the [page about one person](../../server/apps/migration/src/main/resources/migration/reconciliation/apps/people/pages/person.yaml) use all of this.

The Ticket pages add what richer screens need. `PanelForm` edits part of a record in place, and an action can ask first with `confirm`. Blocks with a `view` share one address: the action `show: edit` replaces the blocks of the view `read` with those of `edit`. `Tabs`, `Columns` and `Workspace` arrange other blocks in their slots. Some fields are only known at run time, because administrators define them: a `dynamic` field draws one input for each definition of the record, or of the record that another field chose (`$choice.ticketTypeId`). `VersionHistory` lists the versions of such definitions and designs the next one, and `ChangeHistory` shows what changed in a record. The [Ticket page](../../server/apps/migration/src/main/resources/migration/reconciliation/apps/ticket/pages/ticket.yaml) and the [Ticket type page](../../server/apps/migration/src/main/resources/migration/reconciliation/apps/ticket/pages/ticket-type.yaml) use them.

Components of the catalog are common: they never know a User, a Ticket or any other business object. The page file says which operation to read, which fields to show, what a button does and every text. A [test](../../client/hosts/web/src/features/apps/catalog-imports.test.ts) refuses a component that imports code of one business. A screen that only one business needs, such as the Statement playground, is a page of the Web host instead. A page file can open the pages that the host [names for it](../../client/hosts/web/src/routes.ts), such as `workspace.statementPlayground`.

The catalog checks every prop, input and target page before it draws anything, and a wrong block shows an error without hiding the others. To add a page, add it to the manifest with its file; to add a component, add it to the catalog. Tests prove that every shipped page can be drawn [in every language](../../client/hosts/web/src/features/apps/built-in-apps.test.ts) and that its [group and icon](../../client/hosts/web/src/app/_layouts/workspace/navigation.test.ts) exist.

Workspace navigation reads the apps that the User may see through one operation of the [apps contract](../../client/packages/protocol/src/contracts/apps.ts). The server filters the items; the client ignores codes it does not know. Navigation visibility is not authorization. Ticket list and mutation acknowledgement schemas omit unused custom-field content, while detail operations retain the historical Template and values subject to the existing bounded payload policy. The [client lint guard](../../client/.oxlintrc.json) and its [negative CI probes](../../.github/workflows/client.yaml) reject direct HTTP and Kernel imports in browser feature code; this is an engineering dependency guard, not a security sandbox.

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

The browser holds only a sealed reference to its login. The session itself is shared by all client replicas, so tabs and replicas always see one current state. See [session renewal](session-renewal.md) for concurrency, failure and sign-out guarantees.

Source owners: [session storage](../../client/hosts/web/src/internal/server/auth/session-store.ts), [session configuration](../../client/hosts/web/src/internal/server/auth/runtime.ts), [logout form](../../client/hosts/web/src/internal/runtime/session/SignOutForm.tsx) and [query lifecycle](../../client/hosts/web/src/internal/runtime/query/QueryProvider.tsx).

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

The [session contract](../../client/packages/protocol/src/contracts/language-session.ts) validates each bounded JSON-RPC message. The shared business port routes LSP by session using the typed send operation and pushed `language.message` notifications. A null message ends the subscription. The SDK sends `language.ack` after delivery. The Kernel closes an overflowing session after 16 outstanding messages in either direction. There is no idle receive loop. The [Kernel owner](../../client/packages/kernel/src/modules/language/local-language-worker.ts) bounds session count and buffering, closes a connection's sessions on disconnect and resets the child on a worker-wide error or startup timeout with no remaining sessions. A timed-out startup closes only its own session while other sessions remain active. Session IDs use cryptographically random UUID v4 values without requiring the secure-context randomUUID API. A subsequent session can start a fresh child. Document teardown ends both Worker realms.

The child uses UTF-16 full synchronization and the generated ANTLR parser. Diagnostics include a document version, and the editor drops reports for an older version. A parser resource limit leaves syntax unverified. The authorized schema endpoint returns an effective field list and deterministic revision without compiling a draft. Source changes can trigger authoritative analysis, while cursor movement only requests local completion. The editor enables Apply for an authoritative result matching the current source and schema revision. List execution independently validates the expression and authorizes the result.

[Browser integration](../../client/hosts/web/src/internal/runtime/connection/nested-language-worker.browser.test.tsx) exercises the real Kernel entry, nested Worker, session isolation and Unicode diagnostics. [Advanced search E2E](../../e2e/tests/ticket/advanced-search.spec.ts) exercises authorized schema, caret completion and server validation through the deployed route.

## Design decisions

| Choice                                               | Rationale                                                                           | Trade-off or limitation                             |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------- |
| Dedicated Worker rather than UI-thread execution     | Separate Kernel execution from rendering                                            | Adds message cloning and RPC overhead               |
| Document lifetime rather than connection lifetime    | Reconnect without destroying the execution realm                                    | Issued writes can outlive a connection              |
| Native MessageChannel and shared schemas             | Isolate connection traffic and derive SDK and handler contracts from one definition | Both peers must use the exact same Protocol version |
| Read-only abort after dispatch                       | Avoid treating local cancellation as rollback of a mutation                         | Writes can retain execution slots after timeout     |
| Framework Fast Refresh rather than custom Worker HMR | Avoid a second synchronization mechanism                                            | Reload after Worker or Kernel changes when needed   |

The modular communication design and off-thread execution intent are recorded in [#503](https://github.com/taskmigo/taskmigo/issues/503) and [#510](https://github.com/taskmigo/taskmigo/issues/510). The table explains current design consequences; it does not claim that every alternative was historically evaluated. Compare startup, round-trip latency, main-thread long tasks and memory before claiming a performance improvement.

The Worker entry stays in the web host with an explicit relative asset URL for bundler discovery. See [repository navigation](repository-navigation.md) and [Native TypeScript](../engineering/client/native-typescript.md) for package boundaries and imports.

## Verification and source references

| Test owner                                                                                         | Invariant                                                                                  |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| [Kernel communication](../../client/packages/kernel/src/communication.test.ts)                     | Schema and version validation, correlation, deadlines, cancellation and capacity retention |
| [Type contracts](../../client/packages/kernel/src/communication.types.test.ts)                     | SDK inference and handler compatibility                                                    |
| [Host browser](../../client/hosts/web/src/internal/runtime/connection/connection.browser.test.tsx) | Readiness, independent connections, same-Worker reconnect and failure replacement          |
| [HTTP](../../client/packages/kernel/src/transport/http/http-client.test.ts)                        | Native dispatch, schema parsing and Read-only abort                                        |
| [Authentication runtime](../../client/hosts/web/src/internal/server/auth/runtime.test.ts)          | Session response ordering and generation matching                                          |

[Resource reads](../../client/packages/kernel/src/modules/system/resource-reads.test.ts), [Ticketing](../../client/packages/kernel/src/modules/ticketing/ticketing.test.ts), and [app list](../../client/packages/kernel/src/modules/apps/apps.test.ts) cover domain paths, status, projection and mutation payloads through the native channel. Typechecking, SDK editor-completion checks, production builds and deployed browser flows complement these tests. Test definitions identify verification owners, not a passing execution result.
