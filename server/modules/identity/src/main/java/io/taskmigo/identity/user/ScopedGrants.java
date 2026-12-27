package io.taskmigo.identity.user;

import java.util.Set;
import java.util.UUID;

/// What a User has directly in one Organization or Project.
public record ScopedGrants(UUID userId, Set<UUID> roleIds, Set<UUID> groupIds) {
    public ScopedGrants {
        roleIds = Set.copyOf(roleIds);
        groupIds = Set.copyOf(groupIds);
    }
}
