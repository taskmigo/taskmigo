package io.taskmigo.authorization.request;

import java.util.Set;
import java.util.UUID;

/// The direct Roles and Groups of a user who does not exist, for people who want to know what such a user could do.
public record AssumedAccess(Set<UUID> roleIds, Set<UUID> groupIds) {
    public AssumedAccess {
        roleIds = Set.copyOf(roleIds);
        groupIds = Set.copyOf(groupIds);
    }
}
