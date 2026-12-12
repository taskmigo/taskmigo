# Server Architecture

Status: Accepted for the architecture migration tracked by #252 and the Spring-native application transaction model tracked by #170.

## Decision

Taskmigo server architecture is defined by **Domain-Driven Design + Onion Architecture + Modular Monolith**.

The normative enforcement mechanisms are:

- Gradle project boundaries for meaningful compile-time isolation;
- Spring Modulith for logical module boundaries and deliberately published interfaces;
- ArchUnit for package-level dependency direction and framework-isolation rules.

Hexagonal Architecture is not a normative requirement. Terms such as `port.in`, `port.out`, `adapter.in`, and `adapter.out` may be used locally only when they improve clarity; they must not be required by shared package conventions or by the final architecture tests.

## Executable application boundaries

The server keeps exactly these executable application roots:

```text
server/apps/web
server/apps/worker
server/apps/migration
```

Their responsibilities are runtime composition and framework adaptation:

- `web` owns HTTP/API, OAuth, Spring Security, and web composition;
- `worker` owns background-job runtime and composition;
- `migration` owns migration, installation, provisioning runtime, and its specialized retry/transaction orchestration.

Reusable modules must not depend back on executable applications.

## Final project graph

[Settings](settings.gradle.kts) lists projects. For direct dependencies by scope, see [Web](apps/web/build.gradle.kts), [Worker](apps/worker/build.gradle.kts) or [Migration](apps/migration/build.gradle.kts). From the root, run `rg -F 'project(":' server/apps/web/build.gradle.kts`. Exclude test edges from runtime analysis.

Database remains a runtime capability for datasource/JPA/PostgreSQL and migration resources rather than a compile-time dependency bucket for business modules.

## Package conventions

Business bounded contexts use package-by-feature first. Inside a feature, create only responsibilities that actually exist:

```text
<bounded-context>/
  <feature>/
    domain/
    application/
    persistence/
    configuration/
```

Additional responsibility packages such as `integration` are allowed when ownership is explicit. Specialized transaction mechanics may remain in the responsibility that genuinely owns them, such as Migration installation or a persistence consistency boundary; ordinary application transactions do not require a custom transaction-runner layer.

Do not create empty layers for symmetry. Supporting capabilities such as Language and Query remain simple libraries when they do not have a real domain/application/infrastructure split.

### Domain

Domain packages own business rules, aggregates, entities, value objects, and domain services.

Domain code must not depend on:

- application orchestration;
- persistence or infrastructure implementations;
- framework configuration;
- Spring or JPA;
- executable application code.

### Application

Application packages own use-case orchestration, application services, and application-owned abstractions such as repositories when dependency inversion is required.

Published application contracts remain framework-neutral. Concrete application implementations are Spring-native for transaction declaration and may depend on Spring's declarative transaction annotation package only:

```text
org.springframework.transaction.annotation..
```

Application implementations must not depend on:

- concrete persistence implementations;
- Spring Data repositories;
- JPA entities or APIs;
- programmatic Spring transaction mechanics such as `TransactionTemplate` or `PlatformTransactionManager` for ordinary use cases;
- framework configuration/composition;
- Spring MVC, Spring Security, or unrelated Spring APIs;
- executable application code.

Ordinary application transaction boundaries are expressed directly with `@Transactional`. Default propagation remains `REQUIRED`; query use cases use `readOnly = true` when they previously owned a read-only boundary. Specialized propagation/isolation remains explicit where the behavior genuinely differs, such as Audit `MANDATORY` participation or persistence-level `REQUIRES_NEW`/`REPEATABLE_READ` resolution.

A `package-info.java` may use Spring Modulith metadata to publish a deliberate named interface. That metadata does not make the published application contract framework dependent.

### Persistence and infrastructure

Persistence implementations may depend inward on application-owned abstractions and domain types. JPA and Spring Data dependencies are confined to packages that explicitly own persistence unless a supporting technical capability is intentionally JPA-specific.

### Configuration and composition

Configuration packages may depend inward to wire framework implementations to application contracts. Configuration is an outer responsibility and must not be referenced from domain or ordinary application code.

## Dependency direction

Dependencies point inward:

```text
framework / persistence / configuration
                 |
                 v
            application
                 |
                 v
               domain
```

Removing Hexagonal terminology does not remove dependency inversion. An application service must not depend directly on a concrete JPA repository merely because an `application.port.out` package was removed.

Spring transaction annotations on concrete application implementations describe the runtime boundary of the use case; they do not make persistence or framework implementation details inward dependencies.

## Cross-context communication

Cross-context dependencies use deliberately published provider-owned contracts or events. Consumers must not reach into another bounded context's private persistence, framework, or implementation packages.

Spring Modulith named interfaces describe business or capability ownership rather than transport direction. Published use-case surfaces use names such as `user-use-cases`, `role-use-cases`, and `object-use-cases`; model/event contracts are published separately when consumers need them.

Executable modules declare only the named interfaces they actually consume. For example, Worker is limited to `identity :: user-use-cases`; it does not receive broad access to Identity or unrelated modules merely because those modules are present on the runtime classpath.

## Gradle dependency exposure

Use `api` only when a library's public contract intentionally exposes types owned by another project. Use `implementation` for implementation details and `runtimeOnly` for runtime capabilities that are not part of the consumer compile contract.

The current exported project dependencies are intentional:

- Identity exports Foundation Core, Query, and Authorization because published Identity use cases expose `OffsetPage`, `QueryPredicate`, and authorization predicate types.
- Authorization exports Foundation Core, Language, and Query because its published contracts expose pagination/query types and compiled Language artifacts.
- Audit exports Foundation Core because its published query contract exposes Foundation pagination types.
- Query exports Foundation Core and Language because those types participate in its public query/compiler model.
- JPA Query exports Foundation Core, Query, and its JPA/Spring Data type system because it is deliberately a JPA-specific supporting capability.
- Foundation Spring exports Foundation Core and the framework APIs that form that technical library's public surface.

All other project dependencies remain `implementation` or `runtimeOnly`. Executable applications depend directly only on modules they compile against; they do not repeat transitive dependencies merely to mirror the runtime graph.

## Foundation and supporting capabilities

Foundation remains a dependency floor and must stay domain neutral. Do not move business repositories, generic transaction abstractions, or cross-context contracts into Foundation to solve an ownership problem.

Language, Query, Audit, JPA Query, and Database keep structures proportional to their actual responsibilities. A DDD/Onion package hierarchy is not required where it would be artificial.

## Transaction model

Ordinary reusable-module application transactions are declarative and owned by the concrete use-case implementation:

- ordinary writes use `REQUIRED`;
- ordinary reads use `REQUIRED + readOnly=true`;
- nested ordinary cross-context calls join the caller transaction;
- Audit synchronous append/privacy operations use `MANDATORY` so they cannot create independent audit transactions.

Custom callback transaction runners are not part of the ordinary application model.

Programmatic transaction control remains valid for genuinely specialized mechanics. Migration installation intentionally uses a `TransactionTemplate` with `SERIALIZABLE` isolation and bounded retry, and persistence-level consistency boundaries may declare specialized isolation/propagation directly. These exceptions must not be generalized into a new shared transaction abstraction.

## Architecture enforcement

`server/testing/architecture` provides the reusable Onion/DDD rule set in `OnionArchitectureRules`.

The reusable baseline enforces:

- framework-neutral, inward-facing domain code;
- application code that may use `org.springframework.transaction.annotation..` but rejects all other Spring framework dependencies and outward persistence/configuration implementations;
- JPA and Spring Data containment in explicit persistence packages;
- reusable modules remaining independent from `web`, `worker`, and `migration`;
- tactical domain/application tests remaining independent from outward persistence and Spring test infrastructure.

Bounded contexts may add stricter rules for published contracts, cross-context access, security, transactions, or optimized query paths.

The active regression fixtures live under the Onion-specific `onionfixtures` namespace and intentionally violate representative rules. Their tests must fail when the corresponding ArchUnit rule is applied, proving that the shared rules detect invalid dependency directions instead of merely documenting them. The retired Hexagonal fixture namespace and `HexagonalOnionRules` helper are not part of the final architecture test surface.

## Capability ownership and contract boundaries

The former Module Architecture requirements (ARCH-IF-001–007, ARCH-MOD-001–015, ARCH-DATA-001–005, ARCH-QUAL-001–005, ARCH-CON-001–015 and ARCH-VER-001–008) belong to this engineering owner and its enforced project/package rules, not the Product Specification.

Foundation Core is domain-neutral; Foundation Spring supplies generic integration. Language owns canonical grammar, typing, evaluation and diagnostics; Query owns operation schemas, logical predicates and sorts. Language must not depend on consumer modules, and Query must not depend on Authorization, Identity, Ticket or executable apps. Authorization owns Roles, Statements, grants and decisions independently of private Identity/Ticket state. Identity owns Users, Groups, membership and retention; Ticket owns Ticket/Type/Field/Template behavior. Each owns its persistence translation and resource Query Schemas. Audit owns event append and privacy operations. Resource owners must not transfer domain-specific persistence, query mapping or authorization ownership to generic Database or JPA Query.

Domain events belong to the context completing the transition; publish stable identifiers and immutable necessary data, not mutable aggregates or Web/JPA objects. Do not widen published interfaces to bypass a failed architecture check. Internal capabilities remain internal as described in [internal modules](modules/internal/README.md); inspect actual Gradle and named-interface declarations when modifying exposure. Verify dependency floors, module cycles, private imports, application isolation and inward package rules with the existing Gradle, Spring Modulith and ArchUnit checks, including negative fixtures. A successful compilation does not establish architecture conformance.

The [integration contracts](../docs/architecture/integration-contracts.md) own protocol and query/security guarantees; [migration lifecycle](../docs/architecture/migration-lifecycle.md) owns installation and upgrade. No additional architecture SLA, mandatory port layout or runtime decomposition is implied.

## Consolidated state

The #252 migration no longer carries a compatibility architecture alongside the final model. Retired Hexagonal-only package conventions are protected by capability-specific regression tests where useful, but no shared helper, package alias, or compatibility fixture is required to keep the old topology working.

Internal package compatibility is intentionally not preserved for obsolete architecture paths because Taskmigo is still v0. Provider-owned named interfaces and Gradle project names now describe their final capability ownership.

Architecture migrations must not change business behavior, public HTTP/API contracts, authorization semantics, transaction semantics, database behavior, or persistence/query performance.
