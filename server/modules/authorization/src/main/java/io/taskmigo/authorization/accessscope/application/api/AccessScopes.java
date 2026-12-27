package io.taskmigo.authorization.accessscope.application.api;

import io.taskmigo.authorization.core.AccessScope;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Knows the access scopes that are set up.
public interface AccessScopes {
    /// Returns whether the access scope is set up.
    boolean contains(AccessScope accessScope);

    /// Returns every access scope that is set up, except the Instance.
    List<AccessScope> ownedByOrganizationsAndProjects();

    /// Returns the Organization of each Project whose access scope is set up.
    Map<UUID, UUID> organizationIds(Collection<UUID> projectIds);

    /// Registers an access scope when it is not set up yet.
    ///
    /// @param organizationId the Organization that has the access scope or its Project
    /// @param projectId the Project that has the access scope, or null for the Organization itself
    /// @return whether it was new
    boolean register(UUID organizationId, @Nullable UUID projectId);

    /// Lets no other transaction change access in the access scope before this one ends, so that a change is compared
    /// with what is really stored.
    void lock(AccessScope accessScope);
}
