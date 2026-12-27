package io.taskmigo.authorization.role.application;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.authorization.role.RoleException;
import io.taskmigo.authorization.role.RoleInfo;
import io.taskmigo.authorization.role.application.api.RoleService;
import io.taskmigo.authorization.role.application.internal.RoleCommandService;
import io.taskmigo.authorization.role.domain.RoleRuleViolation;
import io.taskmigo.authorization.role.domain.hierarchy.RoleHierarchy;
import io.taskmigo.authorization.role.domain.hierarchy.RoleHierarchyException;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.query.ListQuerySpec;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.transaction.annotation.Transactional;

/// Coordinates runtime Role profile, hierarchy, and read use cases through application-owned contracts.
@Transactional
public class DefaultRoleService implements RoleService {

    private final RoleCommandService commands;
    private final RoleQueryRepository roles;
    private final RoleHierarchyRepository hierarchies;

    public DefaultRoleService(
        RoleCommandService commands,
        RoleQueryRepository roles,
        RoleHierarchyRepository hierarchies
    ) {
        this.commands = commands;
        this.roles = roles;
        this.hierarchies = hierarchies;
    }

    @Override
    public UUID createRole(
        AccessScope accessScope,
        @Nullable String code,
        @Nullable String displayName,
        @Nullable String description,
        @Nullable Collection<UUID> childRoleIds
    ) {
        Set<UUID> requestedChildIds = childRoleIds == null ? Set.of() : Set.copyOf(childRoleIds);
        RoleHierarchy current = this.hierarchies.loadForMutation(accessScope);
        requireChildren(requestedChildIds, current);

        UUID id;
        try {
            id = this.commands.createRuntime(accessScope, code, displayName, description);
        } catch (RoleRuleViolation exception) {
            throw invalidInput(exception);
        }

        RoleHierarchy requested;
        try {
            requested = current.replacingChildren(id, requestedChildIds);
        } catch (RoleHierarchyException exception) {
            throw new RoleException(RoleException.Type.INVALID_INPUT, hierarchyFailureMessage(exception));
        }

        this.hierarchies.replaceChildren(id, requestedChildIds, requested);
        return id;
    }

    @Transactional(readOnly = true)
    @Override
    public RoleInfo readRole(
        AccessScope accessScope,
        UUID roleId,
        ObjectAuthorizationPredicate<RoleInfo> authorization
    ) {
        return this.roles
            .findForRead(accessScope, roleId, authorization)
            .orElseThrow(() -> new RoleException(RoleException.Type.NOT_FOUND, "Role not found"));
    }

    @Transactional(readOnly = true)
    @Override
    public Map<UUID, Set<UUID>> statementIds(Collection<UUID> roleIds) {
        return roleIds.isEmpty() ? Map.of() : this.roles.statementIdsByRole(Set.copyOf(roleIds));
    }

    @Transactional(readOnly = true)
    @Override
    public void requireRoles(AccessScope accessScope, Collection<UUID> ids) {
        if (!this.roles.containsAll(accessScope, Set.copyOf(ids))) {
            throw new RoleException(RoleException.Type.INVALID_INPUT, "One or more Roles do not exist");
        }
    }

    @Transactional(readOnly = true)
    @Override
    public List<RoleInfo> rolesByCodes(AccessScope accessScope, Collection<String> codes) {
        return codes.isEmpty() ? List.of() : this.roles.findByCodes(accessScope, Set.copyOf(codes));
    }

    @Transactional(readOnly = true)
    @Override
    public List<RoleInfo> rolesByIds(Collection<UUID> ids) {
        if (ids.isEmpty()) {
            return List.of();
        }
        return this.roles
            .findByIds(Set.copyOf(ids))
            .stream()
            .sorted(Comparator.comparing(RoleInfo::displayName).thenComparing(RoleInfo::id))
            .toList();
    }

    @Transactional(readOnly = true)
    @Override
    public OffsetPage<RoleInfo> listRoles(
        AccessScope accessScope,
        int page,
        int perPage,
        ListQuerySpec<RoleInfo> query,
        ObjectAuthorizationPredicate<RoleInfo> authorization
    ) {
        return this.roles.list(accessScope, page, perPage, query, authorization);
    }

    @Override
    public void setChildRoles(AccessScope accessScope, UUID parentRoleId, Collection<UUID> childRoleIds) {
        Set<UUID> requestedIds = Set.copyOf(childRoleIds);
        RoleHierarchy current = this.hierarchies.loadForMutation(accessScope);
        requireRole(parentRoleId, current);
        requireChildren(requestedIds, current);

        RoleHierarchy requested;
        try {
            requested = current.replacingChildren(parentRoleId, requestedIds);
        } catch (RoleHierarchyException exception) {
            throw new RoleException(RoleException.Type.INVALID_INPUT, hierarchyFailureMessage(exception));
        }

        this.hierarchies.replaceChildren(parentRoleId, requestedIds, requested);
    }

    @Transactional(readOnly = true)
    @Override
    public List<RoleInfo> descendantRoles(UUID roleId) {
        this.requireRolesDirect(Set.of(roleId));
        return this.effectiveRolesDirect(Set.of(roleId))
            .stream()
            .filter(role -> !role.id().equals(roleId))
            .toList();
    }

    @Transactional(readOnly = true)
    @Override
    public List<RoleInfo> effectiveRoles(Collection<UUID> roleIds) {
        return this.effectiveRolesDirect(roleIds);
    }

    private List<RoleInfo> effectiveRolesDirect(Collection<UUID> roleIds) {
        Set<UUID> requestedIds = Set.copyOf(roleIds);
        if (requestedIds.isEmpty()) {
            return List.of();
        }
        this.requireRolesDirect(requestedIds);
        return this.roles
            .findByIds(this.hierarchies.descendantRoleIds(requestedIds))
            .stream()
            .sorted((left, right) -> left.id().compareTo(right.id()))
            .toList();
    }

    private void requireRolesDirect(Collection<UUID> ids) {
        if (this.roles.findByIds(Set.copyOf(ids)).size() != Set.copyOf(ids).size()) {
            throw new RoleException(RoleException.Type.INVALID_INPUT, "One or more Roles do not exist");
        }
    }

    private static void requireRole(UUID id, RoleHierarchy hierarchy) {
        if (!hierarchy.contains(id)) {
            throw new RoleException(RoleException.Type.INVALID_INPUT, "Role does not exist");
        }
    }

    private static void requireChildren(Set<UUID> childIds, RoleHierarchy hierarchy) {
        if (!hierarchy.containsAll(childIds)) {
            throw new RoleException(RoleException.Type.INVALID_INPUT, "One or more child Roles do not exist");
        }
    }

    private static RoleException invalidInput(RoleRuleViolation exception) {
        return new RoleException(RoleException.Type.INVALID_INPUT, exception.detail());
    }

    private static String hierarchyFailureMessage(RoleHierarchyException exception) {
        String message = exception.getMessage();
        return message == null ? "Role hierarchy is invalid" : message;
    }
}
