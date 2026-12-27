package io.taskmigo.authorization.provisioning.application.api;

import io.taskmigo.authorization.core.AccessScope;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Installs and restores the managed access rules of Organizations and Projects.
///
/// It gives access to nobody. Whoever sets up an access scope names its first administrators in the same transaction.
public interface ScopeAccessProvisioningService {
    /// Registers the access scope of an Organization or a Project and restores its managed Role with its Statements.
    ///
    /// @param projectId the Project, or null for the Organization itself
    ScopeAccess setUp(UUID organizationId, @Nullable UUID projectId);

    /// Restores the managed Role and Statements of every access scope that is set up, except the Instance.
    void restoreAll();

    /// The outcome of setting up an access scope.
    ///
    /// @param created whether the access scope was not set up before
    /// @param administratorRoleId the managed Role of its administrators
    record ScopeAccess(AccessScope accessScope, boolean created, UUID administratorRoleId) {}
}
