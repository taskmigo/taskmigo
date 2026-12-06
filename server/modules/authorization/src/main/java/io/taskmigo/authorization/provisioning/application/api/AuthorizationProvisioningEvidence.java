package io.taskmigo.authorization.provisioning.application.api;

/// Exposes only the presence of persisted Access Control state for trusted provisioning lifecycle checks.
public interface AuthorizationProvisioningEvidence {
    boolean hasPersistedResources();
}
