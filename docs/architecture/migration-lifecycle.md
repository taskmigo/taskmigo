---
type: Architecture
title: "Migration lifecycle"
description: "Installation, reconciliation, upgrade and release compatibility boundaries."
tags:
  - migration
  - installation
---

# Migration lifecycle

Start with [MigrationPipeline.java](../../server/apps/migration/src/main/java/io/taskmigo/migration/MigrationPipeline.java). Its `executePipeline` method shows the complete data migration flow. Flyway runs first; the startup adapter calls the pipeline once.

| Intent                                    | Mechanism                         |
| ----------------------------------------- | --------------------------------- |
| Maintain system-owned Identity and access | IdentityAccessReconciler and YAML |
| Maintain internal OAuth clients           | OAuthClientReconciler and YAML    |
| Initialize ordinary Ticket data once      | TicketBootstrapStep and YAML      |
| Transform existing historical data        | UpgradeStep                       |
| Change the database schema                | Versioned Flyway SQL              |

ReconciliationExecutor loads and validates both domain definitions before mutation, then explicitly reconciles Identity/Access Control followed by OAuth. Identity/Access Control applies Statements, Roles, Groups and Users in dependency order; explicit removal uses the reverse order.

InstallationStateStore checks the successfully installed product version before reconciliation inside the transaction. The pipeline reconciles managed state, then selects fresh Install plus upgrade baseline or existing pending Upgrade. All data writes and history share a SERIALIZABLE transaction, audit attribution and bounded retries. InstallStep and UpgradeStep beans own their domain configuration and loading; the pipeline has no global business plan or example Ticket option. Both step interfaces execute without a global context; TicketBootstrapStep looks up the active System User only when creating an example.

Ticket definitions are read only when first-install steps execute. The existing TM_INIT_FIRST_TICKET setting controls only the example Ticket; fields and Types are still initialized. No example is backfilled on upgrades. Domain YAML lives under migration/reconciliation/identity-access, migration/reconciliation/oauth and migration/install/ticket.

UpgradeExecutor validates stable, unique numeric version/sequence IDs and runs only pending steps. Historical steps are baselined on fresh installation. Introduce an earlier upgrade phase only for a concrete dependency. Use provider-owned APIs and avoid nontransactional effects inside retryable transactions.

The installation_state row is the sole source of lifecycle state. No row means first installation of the supported schema; an existing row means pending Upgrade only. The target build version is persisted atomically with successful installation or upgrade, even if no historical step is required. The data pipeline rejects an installed version newer than its embedded build version before reconciliation. Flyway still runs before this check: pre-Flyway downgrade prevention and the supported-release upgrade matrix remain first-release gates.

## Release compatibility policy

### Before the first public release

Breaking changes are allowed because Taskmigo has not been released, not because its major version is 1. Maintain the current single `V1__schema.sql`, including `migration_history` and `installation_state`, while the schema is still pre-release. Earlier development database checksums are intentionally unsupported; use a fresh development database or plan an explicit data migration separately.

### After the first public release

Published SQL migrations and executed UpgradeStep IDs and semantics are immutable. Follow Semantic Versioning: patch and minor releases must preserve their promised compatibility and provide a forward migration for supported existing installations when schema or data changes require it. A major release may introduce explicitly documented breaking changes, but must still define its supported upgrade path and data-preservation requirements.

For example, after releasing 1.0.0 with `V1__schema.sql`, a schema change in 1.0.1 can use a new versioned Flyway migration such as `V1_0_1__add_ticket_priority.sql`, followed by `V1_1_0__add_organizations.sql` for a schema change in 1.1.0. These names are illustrative; a release without a schema change needs no new SQL file.

Use versioned UpgradeStep implementations for historical data transformations requiring application/domain behavior. Fresh installation must reach the intended current state without replaying historical data transformations; existing installations must retain user data and execute only pending steps. Review schema and data dependencies before selecting the execution phase. Verify fresh installation, upgrade from supported released versions, migration history, repeated execution, failure recovery, and preservation of existing data. Document operational backup and recovery requirements where applicable.

Before the first public release, align the repository's current one-schema-file-per-major rule and CI verification with immutable incremental Flyway migrations for future patch and minor releases. This is a release gate, not permission to mutate a published migration or defer compatibility after release.

Never disable Flyway validation, repair checksums automatically, or automatically delete existing data.
