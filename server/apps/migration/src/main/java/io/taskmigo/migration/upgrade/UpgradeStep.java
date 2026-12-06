package io.taskmigo.migration.upgrade;

import io.taskmigo.migration.MigrationPlan;

/// Transforms existing data once. Published IDs and semantics must remain immutable.
///
/// Use provider-owned APIs and avoid nontransactional side effects because the coordinator can retry.
public interface UpgradeStep {
    /// Returns a stable numeric version and three-digit positive sequence, e.g. 1.2.0-001.
    String id();

    void execute(MigrationPlan plan);
}
