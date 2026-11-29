# Migration lifecycle

Start with [MigrationPipeline.java](../../server/apps/migration/src/main/java/io/taskmigo/migration/MigrationPipeline.java). Its `executePipeline` method shows the entire data migration order. The dedicated Migration application runs Flyway before the startup adapter invokes the pipeline. Web and Worker do not independently migrate the database.

| Intent                                     | Mechanism                       |
| ------------------------------------------ | ------------------------------- |
| Maintain system-owned resources            | Declarative YAML and Reconciler |
| Initialize ordinary data on fresh installs | Spring InstallationStep         |
| Transform existing historical data         | Spring UpgradeStep              |
| Change the database schema                 | Immutable Flyway SQL            |

The pipeline validates the plan before writes, opens a SERIALIZABLE transaction, reads the installation marker, reconciles managed resources, and selects exactly one branch: fresh Install plus upgrade baseline, or existing pending Upgrade. It records completion in the same transaction. Audit attribution and bounded retries remain shared.

Reconciler declares the dependency order directly: Statements, Roles, Groups and Users are reconciled by the managed-resource owner, followed by OAuth clients. Explicit removal is performed in reverse dependency order. No ordering through reconciliation DI or mutable reconciliation context is needed.

Install discovers ordered Spring InstallationStep beans. UpgradeExecutor discovers UpgradeStep beans, validates unique numeric version/sequence IDs and executes only pending steps. Keep published IDs and step semantics immutable; never use Spring order as upgrade history. Upgrade steps run after reconciliation; introduce an explicit earlier phase only when a concrete upgrade dependency requires it.

Use provider-owned APIs and avoid nontransactional side effects inside retryable transactions. Once recorded, the installation marker is authoritative. During transition from the exact prior V1 schema, protected System User creation distinguishes first install from legacy reconciliation. Existing ordinary data is not seeded again. Other historical V1 checksums are not supported; never bypass Flyway validation with checksum repair.

The additive V1.1 history migration preserves V1 byte-for-byte under the immutable migration direction in [issue #359](https://github.com/taskmigo/taskmigo/issues/359). The root single-file-per-major policy requires alignment before merge. Periodic baselines are not needed yet.
