package io.taskmigo.identity.group.application;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.audit.model.AuditChange;
import io.taskmigo.audit.model.AuditChanges;
import io.taskmigo.audit.model.AuditOperation;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.core.AccessScopeAudit;
import io.taskmigo.authorization.delegation.AccessChange;
import io.taskmigo.authorization.delegation.AccessDelegation;
import io.taskmigo.authorization.delegation.AccessState;
import io.taskmigo.authorization.delegation.application.api.AccessInventory;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.authorization.subject.SubjectRef;
import io.taskmigo.authorization.subject.application.api.SubjectGrantAssignmentService;
import io.taskmigo.authorization.subject.application.api.SubjectGrantQueryService;
import io.taskmigo.identity.authorization.IdentitySubjects;
import io.taskmigo.identity.group.GroupException;
import io.taskmigo.identity.group.GroupInfo;
import io.taskmigo.identity.group.application.api.GroupManagementService;
import io.taskmigo.identity.group.application.api.GroupService;
import io.taskmigo.identity.group.application.internal.GroupCommandService;
import io.taskmigo.identity.group.domain.Group;
import io.taskmigo.identity.group.domain.GroupProfile;
import io.taskmigo.identity.group.domain.GroupRuleViolation;
import io.taskmigo.identity.group.domain.hierarchy.GroupHierarchy;
import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.transaction.annotation.Transactional;

/// Coordinates audited Group changes requested by people as one application transaction each.
@Transactional
public class GroupManagementApplicationService implements GroupManagementService {

    private static final String ENTITY_TYPE = "group";

    private final GroupService groups;
    private final GroupQueryRepository queries;
    private final GroupCommandService commands;
    private final GroupHierarchyRepository hierarchies;
    private final SubjectGrantAssignmentService grantAssignments;
    private final SubjectGrantQueryService grantQueries;
    private final AccessInventory access;
    private final AuditRecorder audits;

    public GroupManagementApplicationService(
        GroupService groups,
        GroupQueryRepository queries,
        GroupCommandService commands,
        GroupHierarchyRepository hierarchies,
        SubjectGrantAssignmentService grantAssignments,
        SubjectGrantQueryService grantQueries,
        AccessInventory access,
        AuditRecorder audits
    ) {
        this.groups = groups;
        this.queries = queries;
        this.commands = commands;
        this.hierarchies = hierarchies;
        this.grantAssignments = grantAssignments;
        this.grantQueries = grantQueries;
        this.access = access;
        this.audits = audits;
    }

    @Override
    public UUID create(
        AccessScope accessScope,
        @Nullable String code,
        @Nullable String displayName,
        @Nullable String description,
        @Nullable Collection<UUID> childGroupIds,
        @Nullable Collection<UUID> roleIds,
        AccessDelegation delegation
    ) {
        this.access.lock(accessScope);
        UUID id = this.groups.create(accessScope, code, displayName, blankToNull(description), childGroupIds, roleIds);
        AccessState given = this.access.ofGroup(accessScope, IdentitySubjects.group(id));
        delegation.require(new AccessChange(accessScope, AccessState.NOTHING, given));
        this.audits.record(ENTITY_TYPE, id, AuditOperation.CREATE, () -> {
            GroupInfo created = this.queries.findByIds(Set.of(id)).getFirst();
            return AccessScopeAudit.with(
                accessScope,
                AuditChanges.builder()
                    .changed("code", null, created.code())
                    .changed("displayName", null, created.displayName())
                    .changed("description", null, created.description())
                    .changed("groupIds", List.of(), ordered(childGroupIds == null ? Set.of() : childGroupIds))
                    .changed("roleIds", List.of(), ordered(roleIds == null ? Set.of() : roleIds))
                    .build()
            );
        });
        return id;
    }

    @Override
    public void update(
        AccessScope accessScope,
        UUID groupId,
        ObjectAuthorizationPredicate<GroupInfo> authorization,
        @Nullable String displayName,
        @Nullable String description,
        @Nullable Collection<UUID> childGroupIds,
        @Nullable Collection<UUID> roleIds,
        AccessDelegation delegation
    ) {
        this.access.lock(accessScope);
        Group group = this.queries.findForUpdate(accessScope, groupId, authorization).orElseThrow(this::notFound);
        SubjectRef subject = IdentitySubjects.group(groupId);
        AccessState before = this.access.ofGroup(accessScope, subject);
        AuditChanges changes = AuditChanges.builder();
        this.updateProfile(group, displayName, description, changes);
        if (childGroupIds != null) {
            this.updateChildren(accessScope, groupId, Set.copyOf(childGroupIds), changes);
        }
        if (roleIds != null) {
            this.updateRoles(accessScope, groupId, Set.copyOf(roleIds), changes);
        }

        List<AuditChange> recorded = changes.build();
        if (!recorded.isEmpty()) {
            delegation.require(new AccessChange(accessScope, before, this.access.ofGroup(accessScope, subject)));
            this.audits.record(ENTITY_TYPE, groupId, AuditOperation.UPDATE, () ->
                AccessScopeAudit.with(accessScope, recorded)
            );
        }
    }

    @Override
    public void delete(
        AccessScope accessScope,
        UUID groupId,
        ObjectAuthorizationPredicate<GroupInfo> authorization,
        AccessDelegation delegation
    ) {
        this.access.lock(accessScope);
        Group group = this.queries.findForDelete(accessScope, groupId, authorization).orElseThrow(this::notFound);
        try {
            group.requireChangeable();
        } catch (GroupRuleViolation violation) {
            throw failure(violation);
        }

        AccessState before = this.access.ofGroup(accessScope, IdentitySubjects.group(groupId));
        GroupHierarchy remaining = this.hierarchies.loadForMutation(accessScope).removing(groupId);
        this.grantAssignments.setRoles(accessScope, IdentitySubjects.group(groupId), Set.of());
        this.hierarchies.remove(groupId, remaining);
        this.commands.delete(group);
        delegation.require(new AccessChange(accessScope, before, AccessState.NOTHING));
        this.audits.record(ENTITY_TYPE, groupId, AuditOperation.DELETE, () ->
            AccessScopeAudit.with(accessScope, List.of(AuditChange.visible("code", group.code().value(), null)))
        );
    }

    private void updateProfile(
        Group group,
        @Nullable String displayName,
        @Nullable String description,
        AuditChanges changes
    ) {
        GroupProfile before = group.profile();
        boolean changed;
        try {
            changed = group.updateProfile(
                displayName == null ? before.displayName() : displayName,
                description == null ? before.description() : blankToNull(description)
            );
        } catch (GroupRuleViolation violation) {
            throw failure(violation);
        }
        if (changed) {
            this.commands.save(group);
        }
        changes
            .changed("displayName", before.displayName(), group.profile().displayName())
            .changed("description", before.description(), group.profile().description());
    }

    private void updateChildren(AccessScope accessScope, UUID groupId, Set<UUID> requested, AuditChanges changes) {
        Set<UUID> before = this.queries
            .findByIds(Set.of(groupId))
            .stream()
            .flatMap(group -> group.children().stream())
            .map(GroupInfo::id)
            .collect(Collectors.toSet());
        if (!before.equals(requested)) {
            this.groups.setChildGroups(accessScope, groupId, requested);
        }
        changes.changed("groupIds", ordered(before), ordered(requested));
    }

    private void updateRoles(AccessScope accessScope, UUID groupId, Set<UUID> requested, AuditChanges changes) {
        SubjectRef subject = IdentitySubjects.group(groupId);
        Set<UUID> before = Set.copyOf(this.grantQueries.roleIds(accessScope, subject));
        if (!before.equals(requested)) {
            this.grantAssignments.setRoles(accessScope, subject, requested);
        }
        changes.changed("roleIds", ordered(before), ordered(requested));
    }

    private GroupException notFound() {
        return new GroupException(GroupException.Type.NOT_FOUND, "Group not found");
    }

    private static GroupException failure(GroupRuleViolation violation) {
        GroupException.Type type =
            violation.reason() == GroupRuleViolation.Reason.MANAGED
                ? GroupException.Type.CONFLICT
                : GroupException.Type.INVALID_INPUT;
        return new GroupException(type, violation.detail(), violation);
    }

    private static @Nullable String blankToNull(@Nullable String value) {
        return value == null || value.isBlank() ? null : value;
    }

    private static List<String> ordered(Collection<UUID> ids) {
        return ids.stream().distinct().sorted().map(UUID::toString).toList();
    }
}
