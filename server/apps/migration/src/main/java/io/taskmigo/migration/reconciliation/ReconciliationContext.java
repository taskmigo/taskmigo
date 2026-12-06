package io.taskmigo.migration.reconciliation;

import io.taskmigo.migration.installation.InstallationPlan;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Carries attempt-local desired state and the first-install signal from managed Identity provisioning.
public final class ReconciliationContext {

    private final InstallationPlan plan;
    private @Nullable UUID createdSystemUser;

    ReconciliationContext(InstallationPlan plan) {
        this.plan = plan;
    }

    public InstallationPlan plan() {
        return this.plan;
    }

    void recordCreatedSystemUser(UUID userId) {
        this.createdSystemUser = userId;
    }

    Optional<UUID> createdSystemUser() {
        return Optional.ofNullable(this.createdSystemUser);
    }
}
