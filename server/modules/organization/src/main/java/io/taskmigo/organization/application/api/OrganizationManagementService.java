package io.taskmigo.organization.application.api;

import io.taskmigo.organization.model.OrganizationInfo;
import java.util.Collection;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Creates, renames, reorganizes, archives and restores Organizations.
///
/// Every effective change is audited in the same transaction, and a change to the current state records nothing. A
/// refused change fails with an `OrganizationException` and leaves every Organization as it was.
public interface OrganizationManagementService {
    /// The audited entity type of an Organization.
    String AUDIT_ENTITY_TYPE = "organization";

    /// Creates an active Organization, as a root when there is no parent, together with its access.
    ///
    /// @param administratorIds the Users who administer it from the start; nobody else has access through the creation,
    ///     neither the creator nor the administrators of its parent
    OrganizationInfo create(
        @Nullable String key,
        @Nullable String name,
        @Nullable UUID parentId,
        Collection<UUID> administratorIds
    );

    OrganizationInfo rename(UUID id, @Nullable String name);

    /// Moves an Organization with everything below it, or makes it a root when there is no parent.
    OrganizationInfo move(UUID id, @Nullable UUID parentId);

    /// Makes an Organization without active children, and its work, read-only.
    OrganizationInfo archive(UUID id);

    OrganizationInfo restore(UUID id);
}
