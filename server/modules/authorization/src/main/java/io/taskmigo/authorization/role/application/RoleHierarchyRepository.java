package io.taskmigo.authorization.role.application;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.role.domain.hierarchy.RoleHierarchy;
import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/// Loads and persists Role hierarchy state without exposing locking or closure-table strategy.
public interface RoleHierarchyRepository {
    /// Loads and locks the hierarchy of one access scope.
    RoleHierarchy loadForMutation(AccessScope accessScope);

    void replaceChildren(UUID roleId, Set<UUID> childIds, RoleHierarchy hierarchy);

    void synchronize(RoleHierarchy hierarchy);

    void remove(UUID roleId, RoleHierarchy hierarchy);

    /// Returns whether another Role has the Role.
    boolean hasParent(UUID roleId);

    List<UUID> descendantRoleIds(Collection<UUID> ancestorRoleIds);
}
