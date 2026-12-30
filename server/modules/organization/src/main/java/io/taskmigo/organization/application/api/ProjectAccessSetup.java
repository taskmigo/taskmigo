package io.taskmigo.organization.application.api;

import java.util.Collection;
import java.util.UUID;

/// Gives a new Project its access rules and first administrators. The module that owns access implements it.
public interface ProjectAccessSetup {
    /// Sets up the access of a Project that the running transaction creates.
    ///
    /// @throws OrganizationException with `INVALID_INPUT` when somebody cannot administer it or nobody is named
    void setUp(UUID organizationId, UUID projectId, Collection<UUID> administratorIds);
}
