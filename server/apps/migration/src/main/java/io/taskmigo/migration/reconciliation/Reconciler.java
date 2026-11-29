package io.taskmigo.migration.reconciliation;

import io.taskmigo.migration.MigrationPlan;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Component;

/// Declares the managed-resource dependency order explicitly.
@Component
public final class Reconciler {

    private final ManagedResourceReconciler resources;
    private final OAuthClientReconciler clients;

    Reconciler(ManagedResourceReconciler resources, OAuthClientReconciler clients) {
        this.resources = resources;
        this.clients = clients;
    }

    public void validate(MigrationPlan plan) {
        this.resources.validate(plan);
        this.clients.validate(plan);
    }

    /// Returns the System User ID only if created during this transaction attempt.
    public Optional<UUID> reconcile(MigrationPlan plan) {
        var createdSystemUser = this.resources.reconcile(plan);
        this.clients.reconcile(plan);
        return createdSystemUser;
    }
}
