package io.taskmigo.authorization.role.persistence;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.role.application.RoleEffectiveStatementRepository;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Repository;

/// Resolves effective Role Statement assignments with bounded closure and Role-row queries.
@Repository
public class JpaRoleEffectiveStatementRepository implements RoleEffectiveStatementRepository {

    private final RoleRepository roles;
    private final RoleHierarchyClosureRepository closures;

    JpaRoleEffectiveStatementRepository(RoleRepository roles, RoleHierarchyClosureRepository closures) {
        this.roles = roles;
        this.closures = closures;
    }

    @Override
    public Set<UUID> statementIdsForRoles(Collection<UUID> roleIds) {
        return this.rolesReachableFrom(roleIds)
            .stream()
            .flatMap(role -> role.statementIds().stream())
            .collect(Collectors.toUnmodifiableSet());
    }

    @Override
    public Set<String> codesForRoles(AccessScope accessScope, Collection<UUID> roleIds) {
        return this.rolesReachableFrom(roleIds)
            .stream()
            .filter(role -> role.accessScope().equals(accessScope))
            .map(RoleEntity::code)
            .collect(Collectors.toUnmodifiableSet());
    }

    @Override
    public boolean containsAll(Set<AccessScope> accessScopes, Collection<UUID> roleIds) {
        Set<UUID> requested = Set.copyOf(roleIds);
        return this.roles
            .findDistinctByIdIn(requested)
            .stream()
            .filter(role -> accessScopes.contains(role.accessScope()))
            .map(RoleEntity::id)
            .collect(Collectors.toSet())
            .containsAll(requested);
    }

    @Override
    public Map<UUID, String> codesByRole(Collection<UUID> roleIds) {
        return this.rolesReachableFrom(roleIds)
            .stream()
            .collect(Collectors.toUnmodifiableMap(RoleEntity::id, RoleEntity::code));
    }

    private List<RoleEntity> rolesReachableFrom(Collection<UUID> roleIds) {
        Set<UUID> requestedRoleIds = Set.copyOf(roleIds);
        if (requestedRoleIds.isEmpty()) {
            return List.of();
        }

        Set<UUID> reachableRoleIds = new HashSet<>(requestedRoleIds);
        this.closures
            .findAllByIdAncestorRoleIdIn(requestedRoleIds)
            .stream()
            .map(RoleHierarchyClosureEntity::descendantRoleId)
            .forEach(reachableRoleIds::add);

        return this.roles.findDistinctByIdIn(reachableRoleIds);
    }

    @Override
    public Map<UUID, List<ReachableRole>> reachableRoles(Collection<UUID> grantedRoleIds) {
        Map<UUID, Set<UUID>> reachableIds = new HashMap<>();
        grantedRoleIds.forEach(id -> reachableIds.put(id, new LinkedHashSet<>(Set.of(id))));
        if (reachableIds.isEmpty()) {
            return Map.of();
        }

        for (RoleHierarchyClosureEntity relation : this.closures.findAllByIdAncestorRoleIdIn(reachableIds.keySet())) {
            Set<UUID> descendants = reachableIds.get(relation.ancestorRoleId());
            if (descendants != null) {
                descendants.add(relation.descendantRoleId());
            }
        }
        Set<UUID> all = reachableIds.values().stream().flatMap(Set::stream).collect(Collectors.toSet());
        Map<UUID, RoleEntity> entities = this.roles
            .findDistinctByIdIn(all)
            .stream()
            .collect(Collectors.toMap(RoleEntity::id, Function.identity()));

        Map<UUID, List<ReachableRole>> result = new HashMap<>();
        reachableIds.forEach((grantedId, ids) -> {
            RoleEntity granted = entities.get(grantedId);
            List<ReachableRole> reachable = new ArrayList<>();
            for (UUID id : ids) {
                RoleEntity role = entities.get(id);
                if (granted != null && role != null) {
                    reachable.add(
                        new ReachableRole(grantedId, granted.displayName(), id, role.displayName(), role.statementIds())
                    );
                }
            }
            result.put(grantedId, List.copyOf(reachable));
        });
        return result;
    }
}
