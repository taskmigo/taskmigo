package io.taskmigo.identity.user.application;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.audit.model.AuditChange;
import io.taskmigo.audit.model.AuditOperation;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.delegation.AccessChange;
import io.taskmigo.authorization.delegation.AccessDelegation;
import io.taskmigo.authorization.delegation.AccessState;
import io.taskmigo.authorization.delegation.application.api.AccessInventory;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.authorization.subject.SubjectRef;
import io.taskmigo.authorization.subject.application.api.SubjectGrantAssignmentService;
import io.taskmigo.authorization.subject.application.api.SubjectGrantQueryService;
import io.taskmigo.identity.authorization.IdentitySubjects;
import io.taskmigo.identity.group.application.api.GroupService;
import io.taskmigo.identity.membership.application.api.MembershipService;
import io.taskmigo.identity.user.UserException;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.identity.user.application.api.UserUpdateService;
import io.taskmigo.identity.user.application.internal.UserCommandService;
import io.taskmigo.identity.user.domain.User;
import io.taskmigo.identity.user.domain.UserProfile;
import io.taskmigo.identity.user.domain.UserRuleViolation;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.transaction.annotation.Transactional;

/// Coordinates a User profile update with its Role and Group assignments as one application transaction.
@Transactional
public class UserUpdateApplicationService implements UserUpdateService {

    private static final String ENTITY_TYPE = "user";

    private final UserQueryRepository queries;
    private final UserCommandService users;
    private final SubjectGrantQueryService grantQueries;
    private final SubjectGrantAssignmentService grantAssignments;
    private final GroupService groups;
    private final MembershipService memberships;
    private final AccessInventory access;
    private final AuditRecorder audits;

    public UserUpdateApplicationService(
        UserQueryRepository queries,
        UserCommandService users,
        SubjectGrantQueryService grantQueries,
        SubjectGrantAssignmentService grantAssignments,
        GroupService groups,
        MembershipService memberships,
        AccessInventory access,
        AuditRecorder audits
    ) {
        this.queries = queries;
        this.users = users;
        this.grantQueries = grantQueries;
        this.grantAssignments = grantAssignments;
        this.groups = groups;
        this.memberships = memberships;
        this.access = access;
        this.audits = audits;
    }

    @Override
    public void update(
        UUID userId,
        ObjectAuthorizationPredicate<UserInfo> authorization,
        @Nullable Set<String> emails,
        @Nullable String firstName,
        @Nullable String lastName,
        @Nullable Collection<UUID> roleIds,
        @Nullable Collection<UUID> groupIds,
        AccessDelegation delegation
    ) {
        if (roleIds != null || groupIds != null) {
            this.access.lock(AccessScope.INSTANCE);
        }
        User user = this.queries
            .findForUpdate(userId, authorization)
            .orElseThrow(() -> new UserException(UserException.Type.NOT_FOUND, "User not found"));
        if (groupIds != null) {
            this.groups.requireGroups(AccessScope.INSTANCE, Set.copyOf(groupIds));
        }

        List<AuditChange> changes = new ArrayList<>();
        this.updateProfile(user, emails, firstName, lastName, changes);
        if (roleIds != null || groupIds != null) {
            AccessState before = this.access.ofUser(userId);
            this.updateRoles(userId, roleIds, changes);
            this.updateGroups(userId, groupIds, changes);
            AccessState after = this.access.ofUser(userId);
            delegation.require(new AccessChange(AccessScope.INSTANCE, before, after));
        }
        if (!changes.isEmpty()) {
            this.audits.record(ENTITY_TYPE, userId, AuditOperation.UPDATE, () -> changes);
        }
    }

    private void updateProfile(
        User user,
        @Nullable Set<String> emails,
        @Nullable String firstName,
        @Nullable String lastName,
        List<AuditChange> changes
    ) {
        UserProfile before = user.profile();
        boolean changed;
        try {
            changed = user.reconcileProfile(
                emails == null ? before.emails() : emails,
                firstName == null ? before.firstName() : firstName,
                lastName == null ? before.lastName() : lastName
            );
        } catch (UserRuleViolation violation) {
            throw new UserException(UserException.Type.INVALID_INPUT, violation.detail(), violation);
        }
        if (!changed) {
            return;
        }

        this.users.save(user);
        UserProfile after = user.profile();
        if (!before.emails().equals(after.emails())) {
            changes.add(
                AuditChange.visible(
                    "emails",
                    before.emails().stream().sorted().toList(),
                    after.emails().stream().sorted().toList()
                )
            );
        }
        if (!before.firstName().equals(after.firstName())) {
            changes.add(AuditChange.visible("firstName", before.firstName(), after.firstName()));
        }
        if (!before.lastName().equals(after.lastName())) {
            changes.add(AuditChange.visible("lastName", before.lastName(), after.lastName()));
        }
    }

    private void updateRoles(UUID userId, @Nullable Collection<UUID> roleIds, List<AuditChange> changes) {
        if (roleIds == null) {
            return;
        }
        Set<UUID> requested = Set.copyOf(roleIds);
        SubjectRef subject = IdentitySubjects.user(userId);
        Set<UUID> before = this.grantQueries.roleIds(AccessScope.INSTANCE, subject);
        if (before.equals(requested)) {
            return;
        }

        this.grantAssignments.setRoles(AccessScope.INSTANCE, subject, requested);
        changes.add(AuditChange.visible("roleIds", ordered(before), ordered(requested)));
    }

    private void updateGroups(UUID userId, @Nullable Collection<UUID> groupIds, List<AuditChange> changes) {
        if (groupIds == null) {
            return;
        }
        Set<UUID> requested = Set.copyOf(groupIds);
        Set<UUID> before = this.memberships.groupsForUser(AccessScope.INSTANCE, userId);
        if (before.equals(requested)) {
            return;
        }

        this.memberships.setGroupsForUser(AccessScope.INSTANCE, userId, requested);
        changes.add(AuditChange.visible("groupIds", ordered(before), ordered(requested)));
    }

    private static List<String> ordered(Collection<UUID> ids) {
        return ids.stream().sorted().map(UUID::toString).toList();
    }
}
