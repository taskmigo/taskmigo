package io.taskmigo.migration.reconciliation;

import io.taskmigo.migration.installation.InstallationPlan;

/// Validates and reconciles system-managed resources on every migration run.
///
/// Implementations run in Spring order within the shared transaction. Validation must not mutate data.
public interface ReconciliationStep {
    void validate(InstallationPlan plan);

    void reconcile(ReconciliationContext context);
}
