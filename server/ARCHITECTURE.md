# Server Architecture

Taskmigo uses Domain-Driven Design, Onion Architecture and a Modular Monolith. This is the server-wide technical ownership model, not a feature specification. Executable applications own runtime composition; reusable modules own business capabilities; dependencies point inward. Published contracts and transaction ownership must remain explicit.

The architecture migration is tracked by [#252](https://github.com/taskmigo/taskmigo/issues/252); the Spring-native transaction model by [#170](https://github.com/taskmigo/taskmigo/issues/170).

## Architecture

```mermaid
flowchart TB
    subgraph apps["Executable applications"]
        web["Web"]
        worker["Worker"]
        migration["Migration"]
    end
    subgraph modules["Reusable modules"]
        contracts["Published application contracts"]
        application["Application implementation"]
        domain["Domain"]
        persistence["Persistence"]
        configuration["Configuration"]
        foundation["Domain-neutral supporting contracts"]
        contracts --> domain
        application --> contracts
        application --> domain
        persistence --> contracts
        persistence --> domain
        configuration --> application
        configuration --> persistence
        application --> foundation
        domain --> foundation
    end
    web --> contracts
    worker --> contracts
    migration --> contracts
```

Arrows describe permitted compile-time dependency directions at the conceptual level, not a full Gradle graph. The supporting-contract node represents only domain-neutral contracts permitted at the relevant layer, not blanket access to every supporting module. Domain must never depend on framework-specific Foundation Spring.

## Executable application boundaries

| Application                                  | Responsibility                                                                        |
| -------------------------------------------- | ------------------------------------------------------------------------------------- |
| [Web](apps/web/build.gradle.kts)             | HTTP/API, OAuth, Spring Security and web composition                                  |
| [Worker](apps/worker/build.gradle.kts)       | Background-job runtime and composition                                                |
| [Migration](apps/migration/build.gradle.kts) | Migration, installation, provisioning and specialized transaction/retry orchestration |

These are the three deployed server application roots. OpenAPI generation is a build-time tool. Reusable modules must not depend on executable applications. Database supplies datasource/JPA/PostgreSQL and migration resources as a runtime capability, not a compile-time dependency bucket.

## Final project graph

[Settings](settings.gradle.kts) owns project membership; the three application build files above own direct dependencies by scope. Exclude test edges from runtime analysis.

## Boundaries

### Package conventions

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

#### Domain

Domain packages own business rules, aggregates, entities, value objects, and domain services.

Domain code must not depend on:

- application orchestration;
- persistence or infrastructure implementations;
- framework configuration;
- Spring or JPA;
- executable application code.

#### Application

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

#### Persistence and infrastructure

Persistence implementations may depend inward on application-owned abstractions and domain types. JPA and Spring Data dependencies are confined to packages that explicitly own persistence unless a supporting technical capability is intentionally JPA-specific.

#### Configuration and composition

Configuration packages may depend inward to wire framework implementations to application contracts. Configuration is an outer responsibility and must not be referenced from domain or ordinary application code.

### Dependency direction

Removing Hexagonal terminology does not remove dependency inversion. Application code must not depend directly on concrete JPA repositories merely because a port package was removed. Spring transaction annotations describe the runtime boundary, not a permission to import outward implementations.

### Cross-context communication

Cross-context dependencies use deliberately published provider-owned contracts or events. Consumers must not reach into another bounded context's private persistence, framework, or implementation packages.

Spring Modulith named interfaces describe business or capability ownership rather than transport direction. Published use-case surfaces use names such as `user-use-cases`, `role-use-cases`, and `object-use-cases`; model/event contracts are published separately when consumers need them.

Executable modules declare only the named interfaces they actually consume. For example, Worker is limited to `identity :: user-use-cases`; it does not receive broad access to Identity or unrelated modules merely because those modules are present on the runtime classpath.

### Gradle dependency exposure

Use `api` only when a public contract exposes types owned by another project. Use `implementation` for implementation details and `runtimeOnly` for runtime capabilities outside the compile contract. Current exports are owned by the [Identity](modules/identity/build.gradle.kts), [Authorization](modules/authorization/build.gradle.kts), [Audit](modules/audit/build.gradle.kts), [Query](modules/query/build.gradle.kts), [JPA Query](modules/internal/jpa-query/build.gradle.kts) and [Foundation Spring](modules/foundation/spring/build.gradle.kts) build files. Applications do not repeat transitive dependencies merely to mirror the runtime graph.

### Foundation and supporting capabilities

Foundation remains a dependency floor and must stay domain neutral. Do not move business repositories, generic transaction abstractions, or cross-context contracts into Foundation to solve an ownership problem.

Language, Query, Audit, JPA Query, and Database keep structures proportional to their actual responsibilities. A DDD/Onion package hierarchy is not required where it would be artificial.

### Capability ownership and contract boundaries

The former Module Architecture requirements (ARCH-IF-001–007, ARCH-MOD-001–015, ARCH-DATA-001–005, ARCH-QUAL-001–005, ARCH-CON-001–015 and ARCH-VER-001–008) belong to this engineering owner and its enforced project/package rules, not the Product Specification.

Foundation Core is domain-neutral; Foundation Spring supplies generic integration. Language owns canonical grammar, typing, evaluation and diagnostics; Query owns operation schemas, logical predicates and sorts. Language must not depend on consumer modules, and Query must not depend on Authorization, Identity, Organization, Ticket or executable apps. Organization owns Organization and Project identities and the business ownership context. Authorization owns Roles, Statements, grants and decisions independently of private Identity/Ticket state. Identity owns shared User accounts, Groups, membership and retention; membership assignments are scoped through Organization ownership. Ticket owns Ticket/Type/Field/Template behavior. Each owns its persistence translation and resource Query Schemas. Audit owns event append and privacy operations. Resource owners must not transfer domain-specific persistence, query mapping or authorization ownership to generic Database or JPA Query.

See [Organization and Project ownership](../docs/architecture/organization-project-ownership.md) for the chosen owner reference, scoped resource inventory, administrative authority, invalid-scope behavior and migration lifecycle.

Domain events belong to the context completing the transition; publish stable identifiers and immutable necessary data, not mutable aggregates or Web/JPA objects. Do not widen published interfaces to bypass a failed architecture check. Internal capabilities remain internal as described in [internal modules](modules/internal/README.md); inspect actual Gradle and named-interface declarations when modifying exposure. Verify dependency floors, module cycles, private imports, application isolation and inward package rules with the existing Gradle, Spring Modulith and ArchUnit checks, including negative fixtures. A successful compilation does not establish architecture conformance.

The [integration contracts](../docs/architecture/integration-contracts.md) own protocol and query/security guarantees; [migration lifecycle](../docs/architecture/migration-lifecycle.md) owns installation and upgrade. No additional architecture SLA, mandatory port layout or runtime decomposition is implied.

## Runtime behavior

### Transaction model

Ordinary reusable-module application transactions are declarative and owned by the concrete use-case implementation:

- ordinary writes use `REQUIRED`;
- ordinary reads use `REQUIRED + readOnly=true`;
- nested ordinary cross-context calls join the caller transaction;
- Audit synchronous append/privacy operations use `MANDATORY` so they cannot create independent audit transactions.

Custom callback transaction runners are not part of the ordinary application model.

Programmatic transaction control remains valid for genuinely specialized mechanics. Migration installation intentionally uses a `TransactionTemplate` with `SERIALIZABLE` isolation and bounded retry, and persistence-level consistency boundaries may declare specialized isolation/propagation directly. These exceptions must not be generalized into a new shared transaction abstraction.

## Design decisions

| Choice                               | Rationale or design consequence                             | Constraint                                                                            |
| ------------------------------------ | ----------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| DDD + Onion + modular monolith       | Preserve business ownership and inward dependency direction | Hexagonal naming is optional, never a required shared convention                      |
| Published provider-owned interfaces  | Consumers depend on contracts, not private implementation   | Do not widen a contract to bypass a failed architecture check                         |
| Declarative application transactions | Use cases own the ordinary transaction boundary             | Specialized migration and persistence control must not become a shared generic runner |

Local names such as `port.in`, `port.out`, `adapter.in` and `adapter.out` are permitted when useful, but must not be mandated by shared package conventions or architecture tests.

### Consolidated state

The #252 migration no longer carries a compatibility architecture alongside the final model. Retired Hexagonal-only package conventions are protected by capability-specific regression tests where useful, but no shared helper, package alias, or compatibility fixture is required to keep the old topology working.

Internal package compatibility is intentionally not preserved for obsolete architecture paths because Taskmigo is still v0. Provider-owned named interfaces and Gradle project names now describe their final capability ownership.

Architecture migrations must not change business behavior, public HTTP/API contracts, authorization semantics, transaction semantics, database behavior, or persistence/query performance.

## Verification and source references

### Architecture enforcement

[OnionArchitectureRules](testing/architecture/src/main/java/io/taskmigo/architecture/OnionArchitectureRules.java) provides the reusable rule set.

The reusable baseline enforces:

- framework-neutral, inward-facing domain code;
- application code that may use `org.springframework.transaction.annotation..` but rejects all other Spring framework dependencies and outward persistence/configuration implementations;
- JPA and Spring Data containment in explicit persistence packages;
- reusable modules remaining independent from `web`, `worker`, and `migration`;
- tactical domain/application tests remaining independent from outward persistence and Spring test infrastructure.

Bounded contexts may add stricter rules for published contracts, cross-context access, security, transactions, or optimized query paths.

The active regression fixtures live under the Onion-specific `onionfixtures` namespace and intentionally violate representative rules. Their tests must fail when the corresponding ArchUnit rule is applied, proving that the shared rules detect invalid dependency directions instead of merely documenting them. The retired Hexagonal fixture namespace and `HexagonalOnionRules` helper are not part of the final architecture test surface.

Use [Web Modulith](apps/web/src/test/java/io/taskmigo/ModulithArchitectureUnitTest.java), [Worker Modulith](apps/worker/src/test/java/io/taskmigo/ModulithArchitectureUnitTest.java) and module-owned architecture tests for actual dependency evidence. Gradle boundaries, Spring Modulith named interfaces and ArchUnit package rules are normative enforcement mechanisms. Passing compilation alone is insufficient.
