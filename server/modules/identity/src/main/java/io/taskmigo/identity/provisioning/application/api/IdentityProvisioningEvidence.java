package io.taskmigo.identity.provisioning.application.api;

/// Exposes only the presence of persisted Identity state for trusted provisioning lifecycle checks.
public interface IdentityProvisioningEvidence {
    boolean hasPersistedResources();
}
