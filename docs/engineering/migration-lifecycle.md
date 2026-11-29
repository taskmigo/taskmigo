# Migration lifecycle

The dedicated Migration application runs Flyway, then coordinates a shared managed reconciliation transaction and selects Install or Upgrade. Web and Worker do not independently migrate the database.

| Intent                                     | Mechanism                                      |
| ------------------------------------------ | ---------------------------------------------- |
| Maintain system-owned resources            | Declarative resources and `ReconciliationStep` |
| Initialize ordinary data on fresh installs | Spring `InstallationStep`                      |
| Transform existing historical data         | Spring `UpgradeStep`                           |
| Change the database schema                 | Immutable Flyway versioned SQL                 |

Reconciliation discovers ordered Spring beans and validates every step before writes. Keep the dependent Statement, Role, Group and User operations together; run OAuth reconciliation afterward. The coordinator creates a new reconciliation context for each transaction attempt, then selects exactly one lifecycle branch. No separate reconciliation workflow or transaction is started.

Install discovers ordered Spring beans and baselines the registered historical upgrade steps. Upgrade discovers Spring beans, validates unique numeric version/sequence IDs and applies only pending steps. Keep IDs and published step semantics immutable; never use Spring order as upgrade history.

Upgrade steps run after reconciliation; a future step requiring earlier execution must introduce an explicit phase dependency before publication.

Both paths share the SERIALIZABLE transaction, audit attribution and bounded retry. Completion history commits with domain changes. Use provider-owned APIs and avoid external side effects inside retryable transactions.

The installation marker is authoritative once recorded. During transition from the exact prior V1 schema, the protected System User creation contract distinguishes first install from legacy reconciliation. Existing ordinary data is not seeded again. Legacy databases with other V1 checksums are not supported by this transition: do not repair or disable Flyway validation to bypass that restriction.

The additive V1.1 history migration preserves V1 byte-for-byte under the maintainer-approved immutable migration direction in [issue #359](https://github.com/taskmigo/taskmigo/issues/359). The root single-file-per-major policy needs to be reconciled before merge. Periodic baselines are not needed yet.
