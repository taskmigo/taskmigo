# Migration lifecycle

Start with [MigrationPipeline.java](../../server/apps/migration/src/main/java/io/taskmigo/migration/MigrationPipeline.java). Its `executePipeline` method shows the complete data migration flow. Flyway runs first; the startup adapter calls the pipeline once.

| Intent                                    | Mechanism                         |
| ----------------------------------------- | --------------------------------- |
| Maintain system-owned Identity and access | IdentityAccessReconciler and YAML |
| Maintain internal OAuth clients           | OAuthClientReconciler and YAML    |
| Initialize ordinary Ticket data once      | TicketBootstrapStep and YAML      |
| Transform existing historical data        | UpgradeStep                       |
| Change the database schema                | Immutable Flyway SQL              |

ReconciliationExecutor loads and validates both domain definitions before mutation, then explicitly reconciles Identity/Access Control followed by OAuth. Identity/Access Control applies Statements, Roles, Groups and Users in dependency order; explicit removal uses the reverse order.

InstallationStateResolver resolves Fresh or Existing before reconciliation inside the transaction. The pipeline reconciles managed state, then selects fresh Install plus upgrade baseline or existing pending Upgrade. All data writes and history share a SERIALIZABLE transaction, audit attribution and bounded retries. InstallStep and UpgradeStep beans own their domain configuration and loading; the pipeline has no global business plan or example Ticket option. Both step interfaces execute without a global context; TicketBootstrapStep looks up the active System User only when creating an example.

Ticket definitions are read only when first-install steps execute. The existing TM_INIT_FIRST_TICKET setting controls only the example Ticket; fields and Types are still initialized. No example is backfilled on upgrades. Domain YAML lives under migration/reconciliation/identity-access, migration/reconciliation/oauth and migration/install/ticket.

UpgradeExecutor validates stable, unique numeric version/sequence IDs and runs only pending steps. Historical steps are baselined on fresh installation. Introduce an earlier upgrade phase only for a concrete dependency. Use provider-owned APIs and avoid nontransactional effects inside retryable transactions.

The installation marker is authoritative once recorded. For the exact prior V1 schema, an existing active protected System User indicates a legacy installation. If it is missing, prior history, user audit records or existing Identity/Access Control rows (including retained and tombstone Users, queried through provider-owned provisioning evidence APIs) are contradictory evidence and fail before reconciliation. A missing marker and no such evidence is treated as fresh under the supported atomic provisioning contract, not as a general recovery mechanism for corrupted databases. Other historical V1 checksums are not supported; never bypass validation through checksum repair. V1.1 preserves V1 byte-for-byte; root schema policy alignment remains required before merge.
