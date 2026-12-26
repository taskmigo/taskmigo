package io.taskmigo.organization.model;

import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Immutable ownership tuple for an Organization or one of its Projects.
///
/// This value is not proof of authorization. A future trusted resolver must validate persisted ownership and current
/// authorization before passing it to a resource operation. Request adapters must not deserialize caller input into it.
public record OwnershipContext(UUID organizationId, @Nullable UUID projectId) {
    public OwnershipContext {
        Objects.requireNonNull(organizationId);
    }

    /// Creates an Organization owner tuple. Trusted operations call this only after resolving and authorizing the owner.
    public static OwnershipContext organization(UUID organizationId) {
        return new OwnershipContext(organizationId, null);
    }

    /// Creates a Project owner tuple. Trusted operations call this only after validating its parent and authorization.
    public static OwnershipContext project(UUID organizationId, UUID projectId) {
        return new OwnershipContext(organizationId, Objects.requireNonNull(projectId));
    }

    /// Returns whether the owner is a Project.
    public boolean projectOwned() {
        return this.projectId != null;
    }
}
