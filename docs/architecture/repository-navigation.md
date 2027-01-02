---
type: Architecture
title: "Repository navigation"
description: "Locate source owners, contracts and verification by subsystem."
tags:
  - navigation
  - architecture
---

# Repository navigation

This is a navigation guide to architecture and source ownership, not a new source of architecture rules. Use it to find the owning implementation before changing code. It explains the repository layout; the [Product Specification](../index.md#product-specification) defines intended product behavior, while the [server instructions](../../server/AGENTS.md) and [contribution guide](../../CONTRIBUTING.md) define engineering constraints.

## Architecture map

### Start with the boundary

- [Client](../../client/): frontend application code and its packages and tests.
- [Design library](../../design/README.md): the OpenPencil components and screens that follow DESIGN.md, and the tooling that checks them.
- [Web application](../../server/apps/web/): REST adapters, OAuth endpoints, HTTP transport, and OpenAPI configuration. An HTTP-specific DTO or controller belongs here, not in a reusable feature module.
- [Worker application](../../server/apps/worker/): background processing.
- [Migration application](../../server/apps/migration/): database migration and initial provisioning.
- [OpenAPI generator](../../server/apps/openapi-generator/): derives the checked-in API description from the implementation.
- [Server modules](../../server/modules/): reusable domain, application and supporting code. Start with the feature-owning module (for example, identity, ticket, authorization or audit); inspect its dependencies rather than routing unrelated behavior through Web.
- [Organization and Project ownership](organization-project-ownership.md): the business owner module, scope context and resource-ownership decisions for cross-scope work.
- [Benchmarks](../../server/benchmarks/): performance experiments and regression measurements, separate from functional tests.
- [E2E](../../e2e/): deployment-level automation, with a reusable SDK and Playwright scenarios.
- [Visual tests](../../visual/): the approved screenshots, captured from the production build with a mock backend.
- [Helm](../../helm/) and [deployment resources](../../deploy/): application packaging and deployment.

### Client ownership

The client workspace contains deployable hosts under `client/hosts/` (Web and Authorization) and reusable libraries under `client/packages/`. The Web application organizes `client/hosts/web/src/` into three ownership areas. `app/` owns Next.js routes, route-only presentation, the workspace shell and composition. `features/` owns business capabilities: ticketing, identity, authorization, audit and configuration. `internal/` owns host implementation: `runtime/` provides the SDK connection, query lifecycle and browser session recovery; `server/` provides authentication and BFF; `shared/` holds Web-specific resource presentation, transitional browser resource access and navigation helpers. Features use the public SDK and only the explicitly allowed internal client helpers; server and runtime do not import each other. `packages/kernel`, `packages/protocol`, `packages/sdk` and `packages/sdk-react` implement the shared typed communication boundary. Registry operations use that boundary; host infrastructure stays independent of business UI. The existing `@taskmigo/foundation` package supplies lower-level reusable primitives. Business routes remain in the root route contract and the Next.js proxy remains at its framework-required entry. Subdivide only when ownership or complexity warrants it; keep tests beside their owner. Use explicit native `#/` imports across folders.

### Server ownership

See [Server architecture](../../server/ARCHITECTURE.md) for normative dependency and transaction rules. Check [Gradle project declarations](../../server/settings.gradle.kts) for actual server module paths. Package and application ownership matters more than similar-looking class names.

## Boundaries and source navigation

### Changing an API

First locate the specified requirement, the feature-owning use case, and the HTTP adapter. Follow the request through authorization, validation, domain behavior, persistence and response mapping as applicable. Identify direct consumers before changing a public contract, including the client and E2E SDK.

The [checked-in OpenAPI snapshot](../../server/apps/web/src/main/resources/static/api/docs/openapi.yaml) is generated. Review its differences as contract evidence; regenerate it rather than writing a guessed description. The [E2E guide](../../e2e/README.md) explains how scenarios call the API through the browser BFF and take its types from this snapshot.

If code, generated documentation and specification disagree, report the discrepancy. The generated artifact describes implementation; it does not by itself approve a requirement change.

### Changing access or visibility

Follow [authorization ownership](integration-contracts.md#authorization-ownership) to the actual installed definitions and [authorization analysis](../engineering/standards/authorization-analysis.md) to trace the relevant operations, grants, access scope and enforcement. This also applies to pickers, defaults, lists, counts, UI actions and refactors that appear to be presentation-only.

### Changing persistence

The [database module](../../server/modules/database/) owns Flyway schema migration. The current [major-version schema](../../server/modules/database/src/main/resources/db/migration/V1__schema.sql) is the place to inspect tables, constraints and indexes. Follow the contribution guide and repository rules for schema evolution and persistence APIs. Check application ownership and integration tests; do not infer a valid migration from entity classes alone.

## Verification and source references

### Finding related knowledge

For changes involving actors, scheduled work, audit transactions or async propagation, start with the [audit attribution guide](audit-attribution.md). For session lifecycle and deployment concerns, read [session renewal](session-renewal.md) and [HTTP sessions](../runbooks/http-sessions.md). For failures after a push, use [CI evidence](../runbooks/ci/evidence.md).

These guides provide orientation, not permission to skip reading the actual source or applicable specification. Verify the relevant execution path at the current revision, especially when changing a cross-application boundary.
