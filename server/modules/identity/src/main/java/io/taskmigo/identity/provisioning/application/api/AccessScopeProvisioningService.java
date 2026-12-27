package io.taskmigo.identity.provisioning.application.api;

import java.util.Collection;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Sets up the access of an Organization or a Project together with its first administrators.
///
/// Whoever creates an Organization or a Project calls it in the same transaction, so that neither exists without the
/// other.
public interface AccessScopeProvisioningService {
    /// Sets up the access scope when it does not exist yet, and gives its administrator Role to the named Users and to
    /// nobody else. When it exists already, this restores its managed Role and Statements and changes no grant.
    ///
    /// @param projectId the Project, or null for the Organization itself
    /// @param administratorIds at least one User; each must be ACTIVE and not the System User
    /// @throws io.taskmigo.identity.provisioning.IdentityProvisioningException when no administrator can be named
    void setUp(UUID organizationId, @Nullable UUID projectId, Collection<UUID> administratorIds);
}
