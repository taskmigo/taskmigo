package io.taskmigo.organization.application.api;

import io.taskmigo.organization.model.ProjectInfo;
import java.util.Collection;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Creates, renames, archives and restores the Projects of an Organization.
///
/// The Organization must be active. Every effective change is audited in the same transaction, and a change to the
/// current state records nothing. A refused change fails with an `OrganizationException` and changes nothing.
public interface ProjectManagementService {
    /// The audited entity type of a Project.
    String AUDIT_ENTITY_TYPE = "project";

    /// Creates an active Project together with its access.
    ///
    /// @param administratorIds the Users who administer it from the start; nobody else has access through the creation
    ProjectInfo create(
        UUID organizationId,
        @Nullable String key,
        @Nullable String name,
        Collection<UUID> administratorIds
    );

    ProjectInfo rename(UUID organizationId, UUID projectId, @Nullable String name);

    /// Makes a Project read-only. Its identity, access rules, members and history stay.
    ProjectInfo archive(UUID organizationId, UUID projectId);

    ProjectInfo restore(UUID organizationId, UUID projectId);
}
