package io.taskmigo.organization.application.api;

import io.taskmigo.organization.model.OwnershipContext;
import java.util.UUID;

/// Validates the owner of work for the modules that store work.
public interface WorkOwnershipService {
    /// Tells whether work of an existing owner can be changed now. It holds nothing, so a change still needs
    /// `requireWritable`.
    boolean isWritable(OwnershipContext owner);

    /// Allows the running transaction to change work, and keeps its owner from being archived until the transaction ends.
    ///
    /// @throws OrganizationException with `NOT_FOUND` when the owner does not exist and `CONFLICT` when it is archived
    void requireWritable(OwnershipContext owner);

    /// Allows the running transaction to change the members or the access of a Project, and keeps the Project and one
    /// active owner of it from being archived until the transaction ends.
    ///
    /// @param organizationId the Organization in which the Project was created, which stores its work, not the one that
    ///     is selected
    /// @throws OrganizationException with `NOT_FOUND` when the Project does not exist and `CONFLICT` when it or every
    ///     Organization that owns it is archived
    void requireProjectChangeable(UUID organizationId, UUID projectId);
}
