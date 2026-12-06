package io.taskmigo.migration.reconciliation;

import io.taskmigo.migration.installation.InstallationPlan;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Component;

/// Executes the shared reconciliation phase once per transaction attempt.
@Component
public final class ManagedReconciliation {

    private final List<ReconciliationStep> steps;

    ManagedReconciliation(List<ReconciliationStep> steps) {
        this.steps = List.copyOf(steps);
    }

    public void validate(InstallationPlan plan) {
        this.steps.forEach(step -> step.validate(plan));
    }

    /// Returns the protected System User ID only if created in this transaction.
    public Optional<UUID> reconcile(InstallationPlan plan) {
        var context = new ReconciliationContext(plan);
        this.steps.forEach(step -> step.reconcile(context));
        return context.createdSystemUser();
    }
}
