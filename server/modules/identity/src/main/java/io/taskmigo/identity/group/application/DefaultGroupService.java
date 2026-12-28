package io.taskmigo.identity.group.application;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.authorization.subject.application.api.SubjectGrantAssignmentService;
import io.taskmigo.authorization.subject.application.api.SubjectGrantQueryService;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.identity.authorization.IdentitySubjects;
import io.taskmigo.identity.group.GroupException;
import io.taskmigo.identity.group.GroupInfo;
import io.taskmigo.identity.group.application.api.GroupService;
import io.taskmigo.identity.group.application.internal.GroupCommandService;
import io.taskmigo.identity.group.domain.GroupRuleViolation;
import io.taskmigo.identity.group.domain.hierarchy.GroupHierarchy;
import io.taskmigo.identity.group.domain.hierarchy.GroupHierarchyException;
import io.taskmigo.query.ListQuerySpec;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.transaction.annotation.Transactional;

/// Coordinates runtime Group profile, hierarchy, and grant-assignment use cases.
@Transactional
public class DefaultGroupService implements GroupService {

    private final GroupCommandService commands;
    private final GroupQueryRepository groups;
    private final GroupHierarchyRepository hierarchies;
    private final SubjectGrantAssignmentService grantAssignments;
    private final SubjectGrantQueryService grantQueries;

    public DefaultGroupService(
        GroupCommandService commands,
        GroupQueryRepository groups,
        GroupHierarchyRepository hierarchies,
        SubjectGrantAssignmentService grantAssignments,
        SubjectGrantQueryService grantQueries
    ) {
        this.commands = commands;
        this.groups = groups;
        this.hierarchies = hierarchies;
        this.grantAssignments = grantAssignments;
        this.grantQueries = grantQueries;
    }

    @Transactional(readOnly = true)
    @Override
    public OffsetPage<GroupInfo> list(
        AccessScope accessScope,
        int page,
        int perPage,
        ListQuerySpec<GroupInfo> query,
        ObjectAuthorizationPredicate<GroupInfo> authorization
    ) {
        return this.groups.list(accessScope, page, perPage, query, authorization);
    }

    @Transactional(readOnly = true)
    @Override
    public GroupInfo read(
        AccessScope accessScope,
        UUID groupId,
        ObjectAuthorizationPredicate<GroupInfo> authorization
    ) {
        return this.groups
            .findForRead(accessScope, groupId, authorization)
            .orElseThrow(() -> new GroupException(GroupException.Type.NOT_FOUND, "Group not found"));
    }

    @Override
    public UUID create(
        AccessScope accessScope,
        @Nullable String code,
        @Nullable String displayName,
        @Nullable String description,
        @Nullable Collection<UUID> childGroupIds,
        @Nullable Collection<UUID> roleIds
    ) {
        Set<UUID> requestedChildIds = childGroupIds == null ? Set.of() : Set.copyOf(childGroupIds);
        Set<UUID> requestedRoleIds = roleIds == null ? Set.of() : Set.copyOf(roleIds);
        GroupHierarchy current = this.hierarchies.loadForMutation(accessScope);
        requireChildren(requestedChildIds, current);

        UUID id;
        try {
            id = this.commands.createRuntime(accessScope, code, displayName, description);
        } catch (GroupRuleViolation exception) {
            throw invalidInput(exception);
        }

        GroupHierarchy requested;
        try {
            requested = current.replacingChildren(id, requestedChildIds);
        } catch (GroupHierarchyException exception) {
            throw new GroupException(GroupException.Type.INVALID_INPUT, hierarchyFailureMessage(exception));
        }

        this.hierarchies.replaceChildren(id, requestedChildIds, requested);
        this.grantAssignments.setRoles(accessScope, IdentitySubjects.group(id), requestedRoleIds);
        return id;
    }

    @Transactional(readOnly = true)
    @Override
    public void requireGroups(AccessScope accessScope, Collection<UUID> ids) {
        if (!this.groups.containsAll(accessScope, Set.copyOf(ids))) {
            throw new GroupException(GroupException.Type.INVALID_INPUT, "One or more Groups do not exist");
        }
    }

    @Transactional(readOnly = true)
    @Override
    public List<GroupInfo> groupsByIds(Collection<UUID> ids) {
        if (ids.isEmpty()) {
            return List.of();
        }
        return this.groups
            .findByIds(Set.copyOf(ids))
            .stream()
            .sorted(Comparator.comparing(GroupInfo::displayName).thenComparing(GroupInfo::id))
            .toList();
    }

    @Transactional(readOnly = true)
    @Override
    public Optional<UUID> globalGroupId() {
        return this.groups
            .findByCodes(AccessScope.INSTANCE, Set.of(GroupInfo.GLOBAL_CODE))
            .stream()
            .filter(GroupInfo::mandatory)
            .map(GroupInfo::id)
            .findFirst();
    }

    @Transactional(readOnly = true)
    @Override
    public Set<UUID> ownedGroups(AccessScope accessScope) {
        return this.groups.ownedBy(accessScope);
    }

    @Transactional(readOnly = true)
    @Override
    public Set<UUID> ownedGroups(AccessScope accessScope, Collection<UUID> ids) {
        return this.groups.owned(accessScope, ids);
    }

    @Transactional(readOnly = true)
    @Override
    public List<GroupInfo> groupsByCodes(AccessScope accessScope, Collection<String> codes) {
        return codes.isEmpty() ? List.of() : this.groups.findByCodes(accessScope, Set.copyOf(codes));
    }

    @Override
    public void setChildGroups(AccessScope accessScope, UUID parentGroupId, Collection<UUID> childGroupIds) {
        Set<UUID> requestedIds = Set.copyOf(childGroupIds);
        GroupHierarchy current = this.hierarchies.loadForMutation(accessScope);
        requireGroup(parentGroupId, current);
        requireChildren(requestedIds, current);

        GroupHierarchy requested;
        try {
            requested = current.replacingChildren(parentGroupId, requestedIds);
        } catch (GroupHierarchyException exception) {
            throw new GroupException(GroupException.Type.INVALID_INPUT, hierarchyFailureMessage(exception));
        }

        this.hierarchies.replaceChildren(parentGroupId, requestedIds, requested);
    }

    @Transactional(readOnly = true)
    @Override
    public Set<UUID> roleIds(UUID groupId) {
        this.requireGroup(groupId);
        return this.grantQueries.roleIds(IdentitySubjects.group(groupId));
    }

    @Override
    public void setRoles(AccessScope accessScope, UUID groupId, Collection<UUID> roleIds) {
        if (this.groups.owned(accessScope, Set.of(groupId)).isEmpty()) {
            throw new GroupException(GroupException.Type.NOT_FOUND, "Group not found");
        }
        this.grantAssignments.setRoles(accessScope, IdentitySubjects.group(groupId), roleIds);
    }

    private void requireGroup(UUID id) {
        if (!this.groups.exists(id)) {
            throw new GroupException(GroupException.Type.NOT_FOUND, "Group not found");
        }
    }

    private static void requireGroup(UUID id, GroupHierarchy hierarchy) {
        if (!hierarchy.contains(id)) {
            throw new GroupException(GroupException.Type.NOT_FOUND, "Group not found");
        }
    }

    private static void requireChildren(Set<UUID> childIds, GroupHierarchy hierarchy) {
        if (!hierarchy.containsAll(childIds)) {
            throw new GroupException(GroupException.Type.INVALID_INPUT, "One or more child Groups do not exist");
        }
    }

    private static GroupException invalidInput(GroupRuleViolation exception) {
        return new GroupException(GroupException.Type.INVALID_INPUT, exception.detail());
    }

    private static String hierarchyFailureMessage(GroupHierarchyException exception) {
        String message = exception.getMessage();
        return message == null ? "Group hierarchy is invalid" : message;
    }
}
