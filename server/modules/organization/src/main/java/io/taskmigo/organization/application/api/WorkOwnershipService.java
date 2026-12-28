package io.taskmigo.organization.application.api;

import io.taskmigo.organization.model.OwnershipContext;

/// Validates the owner of work for the modules that store work.
public interface WorkOwnershipService {
    /// Tells whether work of an existing owner can be changed now. It holds nothing, so a change still needs
    /// `requireWritable`.
    boolean isWritable(OwnershipContext owner);

    /// Allows the running transaction to change work, and keeps its owner from being archived until the transaction ends.
    ///
    /// @throws OrganizationException with `NOT_FOUND` when the owner does not exist and `CONFLICT` when it is archived
    void requireWritable(OwnershipContext owner);
}
