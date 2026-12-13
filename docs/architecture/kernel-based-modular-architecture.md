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

The target layout reserves `platform/` for deployable hosts and composition, `apps/` for business modules, and `packages/` for reusable capabilities. The existing application layout has not yet migrated to this target. The Platform owns hosting, routing and the application shell. Apps own business UI and logic, the SDK owns the public system-service client, Protocol owns versioned contracts, and Kernel owns runtime services. This boundary is independent of deployment topology.

## Communication

Applications consume one shared SDK per authenticated browser runtime. The SDK and Kernel depend on the shared Protocol package; the Kernel never imports SDK implementation. The host composition root owns one Kernel connection and initializes the SDK with its peer MessagePort. The client factory returns a host-owned connection with `sdk`, `close()` and `onTerminated()`; only the frozen service API in `sdk` is passed to Apps and the React provider. Route changes and component mounts do not create or close connections. The host closes the shared connection when tearing down the runtime, including logout; a new browser runtime receives a new connection.

Apps are statically integrated business modules. There is no app installation, manifest, registry, per-app connection lifecycle, app or instance identity, or per-app permission policy. Existing user authorization remains enforced by the backend. The current slice provides the connection primitives; production host integration is not yet implemented.

The communication boundary uses native MessagePort messages even when both sides run in one browser realm. There is no direct-call transport, global SDK singleton or React context requirement. MessageChannel is not isolation or backend authorization; code running in the same realm is still trusted.

## React adapter

The optional `@taskmigo/sdk-react` package exposes `SDKProvider` and `useSDK()`. The host passes its existing SDK instance to the provider; the hook retrieves exactly that instance and rejects use outside the provider. The adapter uses React 19 context provider shorthand and `use()` to read the host-owned instance. The adapter never creates or closes a connection, subscribes to Kernel events, or owns server or form state. Provider mounting, rerendering and unmounting do not change the SDK lifecycle. React is a peer dependency of the adapter only; SDK, Protocol and Kernel remain independent of React. Production host integration is still outside this slice.

## Contract

Protocol v1 owns the request, response and event schemas and the method input and output schemas. A request carries a version, a correlation ID, a method and its input. A response carries the correlation ID and either a validated result or an error code. The protocol does not carry caller app identity or per-app grants. Requests with a different protocol version, invalid input or unknown methods are rejected.

The SDK exposes asynchronous typed methods and validates responses, tracks pending requests and times out unanswered calls. Host-controlled closure rejects pending work. Kernel termination sends a termination event and closes its endpoint; SDK disconnect informs the Kernel before closing. Abrupt peer loss may be detected by request timeout rather than a termination event.

The first vertical slice is `runtime.ping`, which returns the readiness marker `ready` without exposing app identity. Further service methods must define their schemas in the existing contract; backend operations must still enforce user authorization at the server boundary.

Protocol versions are exact-match in this slice. An incompatible version is not silently accepted; introducing another supported version requires explicit compatibility tests and policy.

## Extending services

Define the service schema in Protocol `contracts/` with `defineService` and include it in the explicit contracts composition. An omitted input schema denotes a no-input method (the wire input is a strict empty object); otherwise the SDK accepts typed input followed by optional operation options. Output schemas must describe the wire result and validate consistently on both peers.

Implement the corresponding Kernel service in `services/` with `defineServiceHandlers` and include it in Kernel composition. Its typed handlers receive validated input and a context containing AbortSignal. Missing handlers and incompatible input/output types fail type checking. The SDK factory derives its namespaced methods from the contracts at creation time; no per-operation SDK wrapper or transport change is needed. Transport owns message dispatch, correlation, timeout and cancellation. Explicit composition, not auto-discovery, is the extension mechanism. The generic factories also support isolated contract integration tests.

## Operation cancellation

SDK methods accept an optional native AbortSignal as operation options, separate from method input. A pre-aborted signal rejects with AbortError without sending a request. Aborting a pending request rejects locally, removes its timer and listener, and sends a validated cancel message containing the correlation ID over the existing channel. Timeout also sends cancel and retains the TIMEOUT error code. Late responses are ignored; cancellation does not affect other operations.

Kernel dispatch owns an AbortController for each active request and supplies its signal to the typed handler, including asynchronous handlers. Cancellation aborts the matching signal; disconnect or Kernel shutdown aborts every active signal. Cancelled operations retain their concurrency slot until the handler settles, including after an independent Kernel execution deadline. Unknown or completed cancellation IDs are harmless. Handlers must cooperate by forwarding the signal to asynchronous work; cancellation cannot undo a committed server mutation or preempt synchronous JavaScript. Abrupt transport loss is not a guaranteed remote cancellation.

## Transport hardening

SDK pending requests and Kernel active operations are independently capped (default 64, configurable by the host up to 1,024). The Kernel execution deadline defaults to 30 seconds and returns `TIMEOUT` while requesting cooperative cancellation. Cancelled or timed-out handlers retain their slot until settlement; closing the connection prevents further dispatch. Saturation returns `RESOURCE_LIMIT`, not an automatic retry.

Payloads are bounded before sending and before handler dispatch, and successful results are bounded at both peers. The default structural budget is 256 KiB (host configurable up to 4 MiB), with a maximum depth of 32 and 16,384 visited values. The budget is a conservative estimate, not an exact structured-clone size or a browser sandbox. Wire values are plain data: finite numbers, strings, booleans, null, undefined, arrays and plain objects. Cycles, accessors, binary data, class instances and unsupported values are rejected; use explicit wire DTOs. Raw MessagePort traffic has already been cloned by the browser before receiver validation, so these checks do not prevent same-realm malicious JavaScript or arbitrary browser resource use.

Service and method names are bounded identifiers; reserved lifecycle and prototype names are rejected. Dispatch requires own handlers, uses a Map, and ignores duplicate or malformed correlation IDs that match active operations. SDK service objects and declared contract wrappers are frozen at runtime; this is defensive programming, not an authorization boundary. Request correlation is not replay prevention for business mutations.

## Verification

SDK compile-time tests assert exact inferred types and reject undeclared methods, invalid inputs, missing or extra handlers and invalid cancellation options. The Client typecheck includes these tests. The separate `pnpm test:sdk-dx` gate queries the repository-pinned native TypeScript LSP for real completion candidates on direct SDK, React adapter and additional contract services. No legacy compiler is required. Stateful transport and dispatcher internals use classes with native private fields; service contracts and public SDK composition remain declarative.

The communication tests exercise actual native channels in Node and the browser component test runner. They cover concurrent consumers of one shared SDK, invalid input, unknown methods, unsupported versions, invalid response data, termination and timeout. React browser tests cover shared SDK identity, Strict Mode, remounting, missing-provider errors and host-owned lifecycle. The packages are additive: existing applications are not yet migrated, and no iframe, independent deployment or business ACL changes are included.
