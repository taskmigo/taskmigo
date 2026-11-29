package io.taskmigo.migration.upgrade;

import io.taskmigo.migration.installation.InstallationPlan;

/// Supplies the current desired state to a historical data migration.
public record UpgradeContext(InstallationPlan plan) {}
