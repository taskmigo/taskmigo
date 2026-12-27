package io.taskmigo.identity.membership.application.api;

import io.taskmigo.authorization.core.AccessScope;
import java.util.Collection;
import java.util.Set;
import java.util.UUID;

/// Defines Identity membership commands and direct-membership queries.
public interface MembershipService {
    void addMember(AccessScope accessScope, UUID groupId, UUID userId);

    /// Replaces the Groups of one access scope to which the User belongs. Those of the others stay.
    void setGroupsForUser(AccessScope accessScope, UUID userId, Collection<UUID> groupIds);

    /// Returns the Groups of one access scope to which the User belongs directly.
    Set<UUID> groupsForUser(AccessScope accessScope, UUID userId);
}
