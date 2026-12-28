---
type: Architecture
title: "Migration lifecycle"
description: "Installation, reconciliation, upgrade and release compatibility boundaries."
tags:
  - migration
  - installation
---

# Migration lifecycle

Migration owns schema preparation, managed-resource reconciliation, first installation and historical data upgrades. It is a server runtime boundary, not the business specification for provisioned resources. Installation state and data history must commit with the data they describe.

## Architecture

```mermaid
flowchart TB
    flyway["Flyway schema migration"] --> pipeline["Migration pipeline"]
    pipeline -->|Begin attempt| installed
    subgraph tx["Data migration transaction"]
        installed["Read installed version"]
        installed --> check{"Newer than build"}
        check -->|Yes| reject["Reject downgrade"]
        check -->|No| reconcile["Reconcile managed state"]
        reconcile --> fresh{"First installation"}
        fresh -->|Yes| install["Install and baseline upgrades"]
        fresh -->|No| upgrade["Execute pending upgrades"]
        install --> scopes["Restore access scopes"]
        upgrade --> scopes
        scopes --> record["Record target version"]
    end
```

Arrows represent execution order. Flyway runs before the data transaction; the startup adapter invokes the pipeline once. Failed retryable data attempts roll back before the next attempt.

| Responsibility                  | Owner                                                                                                                                          |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Database schema                 | [Versioned Flyway SQL](../../server/modules/database/src/main/resources/db/migration/V1__schema.sql)                                           |
| Runtime orchestration and retry | [MigrationPipeline](../../server/apps/migration/src/main/java/io/taskmigo/migration/MigrationPipeline.java)                                    |
| Managed declarations            | [ReconciliationExecutor](../../server/apps/migration/src/main/java/io/taskmigo/migration/reconciliation/ReconciliationExecutor.java)           |
| First installation              | [InstallStep](../../server/apps/migration/src/main/java/io/taskmigo/migration/install/InstallStep.java)                                        |
| Historical transformations      | [UpgradeExecutor](../../server/apps/migration/src/main/java/io/taskmigo/migration/upgrade/UpgradeExecutor.java)                                |
| Access scopes                   | [AccessScopeReconciler](../../server/apps/migration/src/main/java/io/taskmigo/migration/reconciliation/accessscope/AccessScopeReconciler.java) |
| Installed product version       | [InstallationStateStore](../../server/apps/migration/src/main/java/io/taskmigo/migration/history/InstallationStateStore.java)                  |

## Boundaries

- The pipeline owns ordering and transaction scope; domain steps own their configuration, loading and provider-owned APIs. There is no global business plan or context shared by InstallStep and UpgradeStep.
- Reconciliation validates both Identity/Access and OAuth definitions before mutation, then applies Identity/Access before OAuth. Statements, Roles, Groups and Users are applied in dependency order; explicit removal uses reverse order.
- The installation_state row is the sole lifecycle authority. No row means first installation; an existing row means pending upgrades only. The target build version is stored even when no historical step is required.
- First-install definitions are read only on the install path. The example Ticket flag affects only the example, not required registry initialization; no example is backfilled on upgrade. See [TicketBootstrapStep](../../server/apps/migration/src/main/java/io/taskmigo/migration/install/ticket/TicketBootstrapStep.java) and [Workspace specification](../product/workspace.md) for the consumer-specific behavior.
- The default Organization is established by a first-install step and by a stable historical upgrade step for already-installed databases using the current schema. This resource is not a managed declaration, and its identity is preserved on repeat migration. See [Organization and Project ownership](organization-project-ownership.md).
- Access scopes are restored after installation or upgrade, because the default Organization must exist. This step sets up the default Organization once, with the User `admin` as its first administrator when there is one, and then restores the managed Role and Statements of every Organization and Project. It never changes a grant in an access scope that is set up already. See [Access scopes](access-scopes.md).
- Managed definitions and ordinary user data have distinct ownership. Do not introduce nontransactional effects into a retryable data transaction.

## Runtime behavior

The pipeline rejects a newer installed version before reconciliation. Reconciliation, install or upgrade, history and version recording share a SERIALIZABLE transaction and system audit provenance. Transient data-access and data-integrity failures receive bounded retries; nonretryable failures propagate. The exact limit belongs to the pipeline source.

Upgrade IDs are stable unique numeric version/sequence identifiers. Fresh installation baselines historical steps instead of replaying them; existing installations execute only pending steps. Introduce an earlier phase only for a concrete dependency.

Flyway has already run when the data downgrade check executes. Pre-Flyway downgrade prevention and the supported-release upgrade matrix remain first-release gates.

## Design decisions

| Choice                                                | Design consequence                                                         |
| ----------------------------------------------------- | -------------------------------------------------------------------------- |
| Separate reconciliation from installation and upgrade | Managed state is maintained without replaying ordinary first-install data  |
| One installation-state owner                          | Lifecycle does not depend on the existence of a particular business record |
| Atomic data and history transaction                   | A failed attempt cannot advance installed version independently of data    |

### Release compatibility policy

#### Before the first public release

Breaking changes are allowed because Taskmigo has not been released, not because its major version is 1. Maintain the current single `V1__schema.sql`, including `migration_history` and `installation_state`, while the schema is still pre-release. Earlier development database checksums are intentionally unsupported; use a fresh development database or plan an explicit data migration separately.

#### After the first public release

Published SQL migrations and executed UpgradeStep IDs and semantics are immutable. Follow Semantic Versioning: patch and minor releases must preserve their promised compatibility and provide a forward migration for supported existing installations when schema or data changes require it. A major release may introduce explicitly documented breaking changes, but must still define its supported upgrade path and data-preservation requirements.

For example, after releasing 1.0.0 with `V1__schema.sql`, a schema change in 1.0.1 can use a new versioned Flyway migration such as `V1_0_1__add_ticket_priority.sql`, followed by `V1_1_0__add_organizations.sql` for a schema change in 1.1.0. These names are illustrative; a release without a schema change needs no new SQL file.

Use versioned UpgradeStep implementations for historical data transformations requiring application/domain behavior. Fresh installation must reach the intended current state without replaying historical data transformations; existing installations must retain user data and execute only pending steps. Review schema and data dependencies before selecting the execution phase. Verify fresh installation, upgrade from supported released versions, migration history, repeated execution, failure recovery, and preservation of existing data. Document operational backup and recovery requirements where applicable.

Before the first public release, align the repository's current one-schema-file-per-major rule and CI verification with immutable incremental Flyway migrations for future patch and minor releases. This is a release gate, not permission to mutate a published migration or defer compatibility after release.

Never disable Flyway validation, repair checksums automatically, or automatically delete existing data.

## Verification and source references

- [Migration integration tests](../../server/apps/migration/src/test/java/io/taskmigo/migration/MigrationIntegrationTest.java): first installation, reconciliation, upgrade history, repeated execution, rollback and data preservation.
- [Definition loader tests](../../server/apps/migration/src/test/java/io/taskmigo/migration/MigrationDefinitionLoaderUnitTest.java): managed definition validation.
- [Migration package architecture tests](../../server/apps/migration/src/test/java/io/taskmigo/migration/MigrationPackageArchitectureUnitTest.java): ownership and package constraints.
- [Server architecture](../../server/ARCHITECTURE.md) and [audit attribution](audit-attribution.md): runtime and transaction boundaries.
