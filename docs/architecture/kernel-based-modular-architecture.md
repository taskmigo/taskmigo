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

Taskmigo is one web application with a shared shell and statically integrated business modules. Independent frontend deployments, iframes, app installation and per-app permissions are not prerequisites. The backend remains the authority for identity, authorization and business outcomes.

## Ownership and communication

```text
Browser document
  Main thread                     Dedicated Worker
  Business features               Kernel
        |
  React SDK adapter
        |
       SDK <--- MessageChannel ---> Dispatcher
                                       |
                                  Domain modules
                                       |
                                    HttpClient
                                       |
  Server                         Same-origin BFF
                                       |
                                     Backend
```

| Owner             | Responsibility                                       | Lifetime         |
| ----------------- | ---------------------------------------------------- | ---------------- |
| Web host          | Routing, authentication composition, document Worker | Document         |
| SDK               | Typed public methods, correlation, local timeout     | Connection       |
| React adapter     | Expose the host-owned SDK through context            | Provider         |
| Protocol          | Versioned request, response and operation schemas    | Shared source    |
| Kernel dispatcher | Validation, dispatch, cancellation, execution limits | Connection       |
| Domain modules    | Business-specific BFF calls                          | Connection       |
| HttpClient        | Stateless HTTP policy and response parsing           | Worker realm     |
| Active handler    | Operation execution and capacity accounting          | Until settlement |

Deployable hosts live in `client/hosts/`; reusable packages live in `client/packages/`. Web routes and composition live in `app/`, capabilities in `features/`, and host implementation in `internal/`. The Worker entry belongs to `internal/runtime/connection/`, not the reusable Kernel. Server-only authentication and BFF belong to `internal/server/`. Features use the public SDK, not connection or server internals. Other legacy resource clients remain on their existing BFF adapter until migrated.

Kernel, Protocol, SDK and the React adapter use package-local native Node imports (`#/*` maps to `./src/*`) with explicit source extensions. Cross-package imports use public `@taskmigo/*` exports. No TypeScript paths or bundler aliases are needed. Keep the Worker entry URL explicitly relative so the bundlers recognize its asset.

## Document and connection lifecycle

```text
Document mount      Start or reuse the document Worker
                            |
Authenticated host  Open a fresh MessageChannel
                            |
Host -> Worker      kernel.connect + transferred port
                            |
Worker              Attach dispatcher and module instances
                            |
SDK -> Kernel       runtime.ping -> ready
                            |
Host                Publish SDK to React provider
                            |
Disconnect          Close SDK and its dispatcher
                    Cancel GET; allow issued writes to settle
                            |
Reconnect           New port and dispatcher, same Worker
                            |
Document destruction / Worker-level failure
                    Browser destroys realm / owner resets failed Worker
```

The root layout initializes the Worker after mount. No Worker or MessagePort is created during server rendering or React render. The authenticated host uses a pure external store and publishes the SDK only after readiness succeeds. A new connection cannot consume old responses. The shared foundation `globalSingleton` keeps the document Worker, connection sequence, HTTP client and attached execution budget stable within their respective JavaScript realms.

The host-only control channel attaches and disconnects individual ports using a small typed message union; business traffic stays on Protocol v1. Normal disconnect does not terminate the Worker or wait for a shutdown acknowledgement. Explicit logout must leave the mounted form intact until its native POST is submitted. Subscription teardown resets the host snapshot; BFCache recovery clears the query cache and reloads the document. Worker-level errors invalidate the owner and close affected SDKs; a subsequent connection can create a replacement. Silent peer loss may only be detected by request timeout.

Development uses normal framework Fast Refresh. Reload the document manually after Worker or Kernel code changes when needed. No custom HMR or revision polling is maintained.

## Public APIs and extension

Protocol owns exact-match versioning, correlation IDs, validated method input and output, and bounded plain-data wire values. The SDK derives its namespaces from those contracts. Features receive the frozen `sdk` object only, not the host-owned connection's `close()` and `onTerminated()`. React 19 `SDKProvider` and `useSDK()` expose the same instance; the adapter neither owns transport nor server/form state.

To add a Kernel capability:

1. Define schemas with `defineService` under Protocol `contracts/` and include the service in the explicit contract composition. Omitted input means a strict empty wire object.
2. Implement the domain-named class under Kernel `modules/` using `ContractHandler<typeof contract>`. Handler input is schema-validated; context contains the operation signal.
3. Instantiate the module in Kernel composition. Registration accepts declared own callable properties or direct class-prototype methods, preserves their receiver and rejects accessors or ancestor methods.
4. Consume the inferred SDK operation from the feature. Use the existing React adapter for React consumers; no per-operation SDK wrapper is required.
5. Cover the new contract, handler behavior, invalid input and relevant cancellation or failure cases using native-channel tests.

Object handlers and generic contract factories remain available for isolated tests. The built-in readiness method performs no I/O. The first vertical slice is `ticketFields` (list, get, create, rename, archive); archive accepts only field identity and sends the terminal status. Existing backend authorization applies to each operation.

Public API documentation lives beside the implementation as TSDoc in Protocol, SDK, Kernel and the React adapter. Use the source definitions for exact types, defaults and signatures rather than duplicating them in this guide.

## HTTP and cancellation

Kernel modules directly import the realm-local stateless Ky-backed HttpClient. Modules provide BFF-relative paths, bodies and response schemas. The client owns JSON handling, status-only HTTP failure results, schema parsing, default headers, no-store caching and no automatic retries. It accepts no arbitrary feature-supplied paths or headers through the SDK. Registry hooks forward query signals and invalidate relevant query keys after confirmed writes.

| Event                                        | GET                | Already-dispatched POST, PUT, PATCH, DELETE |
| -------------------------------------------- | ------------------ | ------------------------------------------- |
| Pre-dispatch cancellation                    | Not sent           | Not sent                                    |
| Operation cancellation                       | Abort              | Continue                                    |
| SDK timeout                                  | Abort              | Continue                                    |
| Connection disconnect                        | Abort              | Continue                                    |
| Document reload, tab close or Worker failure | May be interrupted | May be interrupted                          |

Cancellation rejects the local SDK call and signals the handler; late results are ignored. SDK timeout defaults to 5 seconds; Kernel's cooperative execution deadline defaults to 30 seconds. Neither is a guarantee of HTTP delivery or rollback. The HTTP client checks cancellation again at the native fetch boundary and passes the operation signal only to GET. Ky request and total timeouts are disabled. The backend decides whether an issued mutation succeeds, and unknown outcomes must be checked before retrying.

`close()` stops dispatch and signals cancellation; `shutdown()` additionally awaits handler settlement, with any upper time bound owned by the caller. Neither is ordinary Worker termination.

## Limits and security

SDK pending calls and Kernel active handlers are bounded per connection (default 64, configurable to 1,024). Attached dispatchers also share a 64-business-operation realm budget. The fixed synchronous `runtime.ping` readiness probe bypasses only the shared business budget; per-connection limits still apply. Saturation returns `RESOURCE_LIMIT`. Old connections retain slots until their handlers actually settle; cancellation or a deadline alone does not release a slot. This bounds accumulation but cannot guarantee recovery from indefinitely hanging writes.

Payloads are validated on both peers. Protocol's conservative structural budget defaults to 256 KiB (configurable to 4 MiB), with depth and node-count limits. Use plain wire DTOs rather than class instances, cycles, accessors or unsupported values. Exact limits and supported values are defined in Protocol source. Names are validated, duplicate active IDs are ignored, and service APIs are frozen. These are defensive boundaries, not authorization or replay prevention. Browser cloning occurs before receiver validation. A separate Worker realm is not a sandbox against same-origin code or XSS.

The BFF binds the sealed browser session to a per-login marker. Login creates both; renewal updates only the sealed session; logout expires both with their configured path. A late renewal cannot recreate a missing marker or authenticate a mismatched login. The configured cookie lifetime becomes an absolute login boundary, old cookies require sign-in and a late response may invalidate a newer login. This provisional mitigation does not revoke tokens or coordinate tabs. [#514](https://github.com/taskmigo/taskmigo/issues/514) tracks the deeper authentication investigation.

## Verification

- Native-channel tests cover contract inference, runtime validation, cancellation, timeouts, malformed responses, termination, mutation drain and shared-budget saturation/recovery.
- Host browser tests cover real Worker/port attachment, Strict Mode, early disconnect, same-Worker reconnect, independent SDKs, failure replacement and native logout snapshot stability.
- HTTP tests inspect native requests at dispatch and verify method, body, status, schema and GET-only abort behavior; session tests exercise late-response ordering and mutation timeout UI semantics.
- Client CI runs typecheck, native TypeScript LSP completion (`pnpm test:sdk-dx`), unit/coverage, browser contracts and production build. Deployed flows verify real worker asset resolution and session behavior.

Do not infer a performance improvement from moving work off the main thread. Compare startup, RPC round-trip latency, long tasks and memory under representative operations before making performance claims.
