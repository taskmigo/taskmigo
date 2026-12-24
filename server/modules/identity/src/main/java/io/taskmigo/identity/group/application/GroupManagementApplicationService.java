package io.taskmigo.identity.group.application;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.audit.model.AuditChange;
import io.taskmigo.audit.model.AuditChanges;
import io.taskmigo.audit.model.AuditOperation;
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
    private final AuditRecorder audits;

    public GroupManagementApplicationService(
        GroupService groups,
        GroupQueryRepository queries,
        GroupCommandService commands,
        GroupHierarchyRepository hierarchies,
        SubjectGrantAssignmentService grantAssignments,
        SubjectGrantQueryService grantQueries,
        AuditRecorder audits
    ) {
        this.groups = groups;
        this.queries = queries;
        this.commands = commands;
        this.hierarchies = hierarchies;
        this.grantAssignments = grantAssignments;
        this.grantQueries = grantQueries;
        this.audits = audits;
    }

    @Override
    public UUID create(
        @Nullable String code,
        @Nullable String displayName,
        @Nullable String description,
        @Nullable Collection<UUID> childGroupIds,
        @Nullable Collection<UUID> roleIds
    ) {
        UUID id = this.groups.create(code, displayName, blankToNull(description), childGroupIds, roleIds);
        this.audits.record(ENTITY_TYPE, id, AuditOperation.CREATE, () -> {
            GroupInfo created = this.queries.findByIds(Set.of(id)).getFirst();
            return AuditChanges.builder()
                .changed("code", null, created.code())
                .changed("displayName", null, created.displayName())
                .changed("description", null, created.description())
                .changed("groupIds", List.of(), ordered(childGroupIds == null ? Set.of() : childGroupIds))
                .changed("roleIds", List.of(), ordered(roleIds == null ? Set.of() : roleIds))
                .build();
        });
        return id;
    }

    @Override
    public void update(
        UUID groupId,
        ObjectAuthorizationPredicate<GroupInfo> authorization,
        @Nullable String displayName,
        @Nullable String description,
        @Nullable Collection<UUID> childGroupIds,
        @Nullable Collection<UUID> roleIds
    ) {
        Group group = this.queries.findForUpdate(groupId, authorization).orElseThrow(this::notFound);
        AuditChanges changes = AuditChanges.builder();
        this.updateProfile(group, displayName, description, changes);
        if (childGroupIds != null) {
            this.updateChildren(groupId, Set.copyOf(childGroupIds), changes);
        }
        if (roleIds != null) {
            this.updateRoles(groupId, Set.copyOf(roleIds), changes);
        }

        List<AuditChange> recorded = changes.build();
        if (!recorded.isEmpty()) {
            this.audits.record(ENTITY_TYPE, groupId, AuditOperation.UPDATE, () -> recorded);
        }
    }

    @Override
    public void delete(UUID groupId, ObjectAuthorizationPredicate<GroupInfo> authorization) {
        Group group = this.queries.findForDelete(groupId, authorization).orElseThrow(this::notFound);
        try {
            group.requireChangeable();
        } catch (GroupRuleViolation violation) {
            throw failure(violation);
        }

        GroupHierarchy remaining = this.hierarchies.loadForMutation().removing(groupId);
        this.grantAssignments.setRoles(IdentitySubjects.group(groupId), Set.of());
        this.hierarchies.remove(groupId, remaining);
        this.commands.delete(group);
        this.audits.record(ENTITY_TYPE, groupId, AuditOperation.DELETE, () ->
            List.of(AuditChange.visible("code", group.code().value(), null))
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

    private void updateChildren(UUID groupId, Set<UUID> requested, AuditChanges changes) {
        Set<UUID> before = this.queries
            .findByIds(Set.of(groupId))
            .stream()
            .flatMap(group -> group.children().stream())
            .map(GroupInfo::id)
            .collect(Collectors.toSet());
        if (!before.equals(requested)) {
            this.groups.setChildGroups(groupId, requested);
        }
        changes.changed("groupIds", ordered(before), ordered(requested));
    }

    private void updateRoles(UUID groupId, Set<UUID> requested, AuditChanges changes) {
        SubjectRef subject = IdentitySubjects.group(groupId);
        Set<UUID> before = Set.copyOf(this.grantQueries.roleIds(subject));
        if (!before.equals(requested)) {
            this.grantAssignments.setRoles(subject, requested);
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
