---
type: Architecture
title: "Kernel-based modular architecture"
description: "Versioned communication between applications and the kernel over native MessageChannel."
tags:
  - architecture
  - modularity
  - protocol
---

# Kernel-based modular architecture

Taskmigo is a unified web application with a shared shell, navigation and business screens. Apps are business modules, not necessarily separately deployed frontends. A shared React runtime and one deployment are valid. Micro Frontend, iframe, window management and independent deployment are not prerequisites.

## Ownership

The client workspace uses `hosts/` for deployable runtimes (`web` and `authorization`) and `packages/` for reusable capabilities. The Web host owns hosting, routing and the application shell; business modules live in its `src/features/`. The SDK owns the public system-service client, Protocol owns versioned contracts, and Kernel owns runtime services. This boundary is independent of deployment topology; no separate `apps/` or `platform/` workspace is needed.

## Communication

Applications consume one shared SDK per authenticated browser runtime. The SDK and Kernel depend on the shared Protocol package; the Kernel never imports SDK implementation. The host composition root owns one Kernel connection and initializes the SDK with its peer MessagePort. The client factory returns a host-owned connection with `sdk`, `close()` and `onTerminated()`; only the frozen service API in `sdk` is passed to Apps and the React provider. Route changes and component mounts do not create or close connections. The host closes the shared connection when tearing down the runtime, including logout; a new browser runtime receives a new connection.

Apps are statically integrated business modules. There is no app installation, manifest, registry, per-app connection lifecycle, app or instance identity, or per-app permission policy. Existing user authorization remains enforced by the backend. Web now composes the production browser runtime in its authenticated layout. Other existing resource clients remain on their original BFF adapter until separately migrated.

The production Web host starts a module Dedicated Worker per authenticated browser runtime. The worker calls `connectKernel()`, transfers its SDK-side MessagePort to the host, and keeps the dispatcher and service execution off the main thread. The host constructs the SDK and publishes it only after `runtime.ping` succeeds. Worker control messages are reserved for bootstrap and shutdown; business requests, responses and cancellation use the unchanged Protocol v1 over MessagePort. There is no direct-call transport, global SDK singleton, React context requirement or SharedWorker. The worker has a separate JavaScript realm, not a security sandbox against same-origin code or XSS; the backend remains the authorization authority.

## React adapter

The optional `@taskmigo/sdk-react` package exposes `SDKProvider` and `useSDK()`. The host passes its existing SDK instance to the provider; the hook retrieves exactly that instance and rejects use outside the provider. The adapter uses React 19 context provider shorthand and `use()` to read the host-owned instance. The adapter never creates or closes a connection, subscribes to Kernel events, or owns server or form state. Provider mounting, rerendering and unmounting do not change the SDK lifecycle. React is a peer dependency of the adapter only; SDK, Protocol and Kernel remain independent of React. The Web authenticated host owns the adapter and its connection; it creates no Worker or MessagePorts during server rendering.

## Contract

Protocol v1 owns the request, response and event schemas and the method input and output schemas. A request carries a version, a correlation ID, a method and its input. A response carries the correlation ID and either a validated result or an error code. The protocol does not carry caller app identity or per-app grants. Requests with a different protocol version, invalid input or unknown methods are rejected.

The SDK exposes asynchronous typed methods and validates responses, tracks pending requests and times out unanswered calls. Host-controlled closure rejects pending work. Kernel termination sends a termination event and closes its endpoint; SDK disconnect informs the Kernel before closing. The host bounds startup to ten seconds and graceful worker shutdown to one second; closing the host rejects pending SDK calls immediately, sends shutdown on the Worker control channel, and starts the fallback timer. `KernelConnection.shutdown()` stops dispatch, aborts active handlers and awaits their settlement, including handlers already aborted by SDK disconnect. Only then does the Worker acknowledge shutdown and close its own realm. The host releases listeners and the timer on acknowledgement; it calls `worker.terminate()` on timeout or Worker failure. Navigation does not wait for acknowledgement: document teardown can end the Worker first, so shutdown is best effort during logout. Explicit session shutdown does not replace the mounted React tree: the native logout form must remain connected until the browser submits its POST. Snapshot reset belongs to subscription teardown or BFCache recovery, not the form submit handler. Worker errors, message errors and remote transport termination close the connection and expose a recoverable failure state. Silent peer loss may still be detected only by request timeout rather than a termination event. No mutation is replayed automatically.

The readiness operation `runtime.ping` returns `ready` without exposing app identity. The first business vertical slice is `ticketFields` with list, get, create, rename and archive operations, including list metadata, immutable field DTOs and typed HTTP failure status. Archive accepts only a field identity and sends a terminal status update without a simultaneous label change. Further service methods must define their schemas in the existing contract; backend operations must still enforce user authorization at the server boundary.

Protocol versions are exact-match in this slice. An incompatible version is not silently accepted; introducing another supported version requires explicit compatibility tests and policy.

## Extending services

Define the service schema in Protocol `contracts/` with `defineService` and include it in the explicit contracts composition. An omitted input schema denotes a no-input method (the wire input is a strict empty object); otherwise the SDK accepts typed input followed by optional operation options. Output schemas must describe the wire result and validate consistently on both peers.

Implement the corresponding Kernel service in `services/` with `defineServiceHandlers` and include it in Kernel composition. Its typed handlers receive validated input and a context containing AbortSignal. Missing handlers and incompatible input/output types fail type checking. The SDK factory derives its namespaced methods from the contracts at creation time; no per-operation SDK wrapper or transport change is needed. Transport owns message dispatch, correlation, timeout and cancellation. Explicit composition, not auto-discovery, is the extension mechanism. The generic factories also support isolated contract integration tests.

## Web composition and registry migration

The current Web layout retains `hosts/web/src/app/` for routes, `features/` for business UI and `internal/` for host implementation. Its `runtime/` owns browser connection, query lifecycle and session recovery; `server/` owns server-only authentication and BFF; `shared/` owns reusable Web resource presentation, transitional browser resource access and neutral authentication navigation. Features may use shared resources and session recovery, not server or connection internals. There is no application-local Kernel. The authenticated layout uses a host-owned external store to establish one connection after browser mount, with hydration-safe connecting and failure states; subscription teardown closes it. The worker entry point belongs to the Web host, not the reusable Kernel. Logout, 401 recovery and BFCache restoration close the connection before document navigation. Query cache clearing and BFF authentication remain in their existing owners. This does not implement cross-tab session coordination.

Registry hooks use the React SDK adapter with TanStack Query, forwarding query AbortSignal and invalidating the same query keys after confirmed writes. Kernel's registry service calls only the same-origin Ticket Field BFF routes; it cannot accept arbitrary paths or request headers from an App. A typed result carries successful DTOs or an HTTP status, preserving the current conflict, validation and authorization UX without serializing arbitrary server error bodies. The backend remains the authorization authority. Ticket Type field selection reuses the same registry query. Other legacy feature requests are unchanged.

## Operation cancellation

SDK methods accept an optional native AbortSignal as operation options, separate from method input. A pre-aborted signal rejects with AbortError without sending a request. Aborting a pending request rejects locally, removes its timer and listener, and sends a validated cancel message containing the correlation ID over the existing channel. Timeout also sends cancel and retains the TIMEOUT error code. Late responses are ignored; cancellation does not affect other operations.

Kernel dispatch owns an AbortController for each active request and supplies its signal to the typed handler, including asynchronous handlers. Cancellation aborts the matching signal; disconnect or Kernel shutdown aborts every active signal. `close()` is synchronous; `shutdown()` additionally waits for the tracked handler completions. The caller owns the upper time bound. Cancelled operations retain their concurrency slot until the handler settles, including after an independent Kernel execution deadline. Unknown or completed cancellation IDs are harmless. Handlers must cooperate by forwarding the signal to asynchronous work; cancellation cannot undo a committed server mutation or preempt synchronous JavaScript. Abrupt transport loss is not a guaranteed remote cancellation.

## Transport hardening

SDK pending requests and Kernel active operations are independently capped (default 64, configurable by the host up to 1,024). The Kernel execution deadline defaults to 30 seconds and returns `TIMEOUT` while requesting cooperative cancellation. Cancelled or timed-out handlers retain their slot until settlement; closing the connection prevents further dispatch. Saturation returns `RESOURCE_LIMIT`, not an automatic retry.

Payloads are bounded before sending and before handler dispatch, and successful results are bounded at both peers. The default structural budget is 256 KiB (host configurable up to 4 MiB), with a maximum depth of 32 and 16,384 visited values. The budget is a conservative estimate, not an exact structured-clone size or a browser sandbox. Wire values are plain data: finite numbers, strings, booleans, null, undefined, arrays and plain objects. Cycles, accessors, binary data, class instances and unsupported values are rejected; use explicit wire DTOs. Raw MessagePort traffic has already been cloned by the browser before receiver validation, so these checks do not prevent same-realm malicious JavaScript or arbitrary browser resource use.

Service and method names are bounded identifiers; reserved lifecycle and prototype names are rejected. Dispatch requires own handlers, uses a Map, and ignores duplicate or malformed correlation IDs that match active operations. SDK service objects and declared contract wrappers are frozen at runtime; this is defensive programming, not an authorization boundary. Request correlation is not replay prevention for business mutations.

## Verification

SDK compile-time tests assert exact inferred types and reject undeclared methods, invalid inputs, missing or extra handlers and invalid cancellation options. The Client typecheck includes these tests. The separate `pnpm test:sdk-dx` gate queries the repository-pinned native TypeScript LSP for real completion candidates on direct SDK, React adapter and additional contract services. No legacy compiler is required. Stateful transport and dispatcher internals use classes with native private fields; service contracts and public SDK composition remain declarative.

The communication tests exercise actual native channels in Node and the browser component test runner. They cover concurrent consumers of one shared SDK, invalid input, unknown methods, unsupported versions, invalid response data, termination and timeout. Web host browser tests additionally exercise the real module worker and transferred channel, startup/teardown races, independent host connections, cancellation, graceful acknowledgement, forced termination after missing acknowledgement and simulated worker errors. Kernel channel tests prove that shutdown remains pending until aborted handlers settle, including after SDK disconnect. The production Next.js bundle and deployed browser flows must establish that worker assets and same-origin BFF access work outside the component test bundler. Performance improvement requires measuring startup, RPC latency and main-thread blocking rather than assuming faster HTTP calls. React browser tests cover shared SDK identity, Strict Mode, remounting, missing-provider errors and host-owned lifecycle. The registry integration adds native-channel BFF adapter tests and authenticated host lifecycle tests. Other legacy feature requests remain unmigrated; no iframe, independent deployment or business ACL changes are included.
