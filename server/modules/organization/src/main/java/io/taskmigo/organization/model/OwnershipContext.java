package io.taskmigo.organization.model;

import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Immutable ownership tuple for an Organization or one of its Projects.
///
/// This value is not proof of authorization. A request adapter builds it only from the Organization in which the request
/// was authorized, and never from caller input.
public record OwnershipContext(UUID organizationId, @Nullable UUID projectId) {
    public OwnershipContext {
        Objects.requireNonNull(organizationId);
    }

    /// Returns the owner of work for which no Organization was selected.
    public static OwnershipContext defaultOrganization() {
        return new OwnershipContext(DefaultOrganization.ID, null);
    }

    /// Creates an Organization owner tuple. Trusted operations call this only after resolving and authorizing the owner.
    public static OwnershipContext organization(UUID organizationId) {
        return new OwnershipContext(organizationId, null);
    }

    /// Creates a Project owner tuple. Trusted operations call this only after validating its parent and authorization.
    public static OwnershipContext project(UUID organizationId, UUID projectId) {
        return new OwnershipContext(organizationId, Objects.requireNonNull(projectId));
    }

    /// Returns the identity of what owns the work itself: the Project, or else the Organization. No two owners share
    /// one.
    public UUID ownerId() {
        return this.projectId == null ? this.organizationId : this.projectId;
    }
}
