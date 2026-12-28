package io.taskmigo.identity.provisioning.application;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.audit.model.AuditChange;
import io.taskmigo.audit.model.AuditChanges;
import io.taskmigo.audit.model.AuditOperation;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.subject.application.api.SubjectGrantAssignmentService;
import io.taskmigo.authorization.subject.application.api.SubjectGrantQueryService;
import io.taskmigo.identity.authorization.IdentitySubjects;
import io.taskmigo.identity.group.application.api.GroupService;
import io.taskmigo.identity.membership.application.api.MembershipService;
import io.taskmigo.identity.provisioning.IdentityProvisioningException;
import io.taskmigo.identity.provisioning.IdentityProvisioningResult;
import io.taskmigo.identity.provisioning.application.api.IdentityProvisioningService;
import io.taskmigo.identity.user.UserException;
import io.taskmigo.identity.user.UserStatus;
import io.taskmigo.identity.user.application.internal.UserCommandService;
import io.taskmigo.identity.user.application.internal.UserDeletionLifecycleService;
import io.taskmigo.identity.user.application.internal.UserMutationResult;
import io.taskmigo.identity.user.domain.User;
import io.taskmigo.identity.user.domain.UserRuleViolation;
import java.time.Clock;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.transaction.annotation.Transactional;

/// Reconciles managed Identity state of the Instance through canonical User, Membership, and Access Control contracts.
@Transactional
public class DefaultIdentityProvisioningService implements IdentityProvisioningService {

    private static final String ENTITY_TYPE = "user";

    private final UserCommandService users;
    private final SubjectGrantAssignmentService grantAssignments;
    private final SubjectGrantQueryService grantQueries;
    private final MembershipService memberships;
    private final GroupService groups;
    private final UserDeletionLifecycleService deletion;
    private final AuditRecorder audits;
    private final Clock clock;

    public DefaultIdentityProvisioningService(
        UserCommandService users,
        SubjectGrantAssignmentService grantAssignments,
        SubjectGrantQueryService grantQueries,
        MembershipService memberships,
        GroupService groups,
        UserDeletionLifecycleService deletion,
        AuditRecorder audits,
        Clock clock
    ) {
        this.users = users;
        this.grantAssignments = grantAssignments;
        this.grantQueries = grantQueries;
        this.memberships = memberships;
        this.groups = groups;
        this.deletion = deletion;
        this.audits = audits;
        this.clock = clock;
    }

    @Override
    public IdentityProvisioningResult<UUID> reconcileUser(
        @Nullable String username,
        @Nullable String initialPasswordHash,
        @Nullable Collection<String> emails,
        @Nullable String firstName,
        @Nullable String lastName,
        Collection<UUID> roleIds,
        Collection<UUID> groupIds
    ) {
        return this.reconcileUserInTransaction(
            username,
            initialPasswordHash,
            emails,
            firstName,
            lastName,
            roleIds,
            groupIds
        );
    }

    @Override
    public boolean deleteUser(String username) {
        return this.deleteUserInTransaction(username);
    }

    private IdentityProvisioningResult<UUID> reconcileUserInTransaction(
        @Nullable String username,
        @Nullable String initialPasswordHash,
        @Nullable Collection<String> emails,
        @Nullable String firstName,
        @Nullable String lastName,
        Collection<UUID> roleIds,
        Collection<UUID> groupIds
    ) {
        Set<UUID> requestedRoleIds = Set.copyOf(roleIds);
        Set<UUID> requestedGroupIds = this.withGlobal(groupIds);

        UserMutationResult mutation;
        try {
            mutation = this.users.reconcileManaged(username, initialPasswordHash, emails, firstName, lastName);
        } catch (UserRuleViolation exception) {
            throw provisioningFailure(exception);
        }

        UUID id = mutation.id();
        if (mutation.created()) {
            this.grantAssignments.setRoles(AccessScope.INSTANCE, IdentitySubjects.user(id), requestedRoleIds);
            this.grantAssignments.setStatements(AccessScope.INSTANCE, IdentitySubjects.user(id), Set.of());
            this.memberships.setGroupsForUser(AccessScope.INSTANCE, id, requestedGroupIds);
            this.audits.record(ENTITY_TYPE, id, AuditOperation.CREATE, () -> {
                User created = this.users.findByUsername(username).orElseThrow();
                AuditChanges changes = AuditChanges.builder()
                    .add(AuditChange.visible("username", null, created.username().value()))
                    .changed("emails", null, created.profile().emails().stream().sorted().toList())
                    .changed("firstName", null, created.profile().firstName())
                    .changed("lastName", null, created.profile().lastName())
                    .changed("roleIds", null, ordered(requestedRoleIds))
                    .changed("groupIds", null, ordered(requestedGroupIds));
                if (created.credential().initialized()) {
                    changes.add(AuditChange.sensitive("passwordHash"));
                }
                return changes.build();
            });
            return new IdentityProvisioningResult<>(id, IdentityProvisioningResult.Change.CREATED);
        }

        Set<UUID> beforeRoleIds = this.grantQueries.roleIds(AccessScope.INSTANCE, IdentitySubjects.user(id));
        Set<UUID> beforeStatementIds = this.grantQueries.statementIds(AccessScope.INSTANCE, IdentitySubjects.user(id));
        Set<UUID> beforeGroupIds = this.memberships.groupsForUser(AccessScope.INSTANCE, id);

        boolean rolesChanged = !beforeRoleIds.equals(requestedRoleIds);
        boolean statementsChanged = !beforeStatementIds.isEmpty();
        boolean groupsChanged = !beforeGroupIds.equals(requestedGroupIds);

        List<AuditChange> changes = new ArrayList<>(mutation.changes());
        if (rolesChanged) {
            changes.add(AuditChange.visible("roleIds", ordered(beforeRoleIds), ordered(requestedRoleIds)));
            this.grantAssignments.setRoles(AccessScope.INSTANCE, IdentitySubjects.user(id), requestedRoleIds);
        }
        if (statementsChanged) {
            changes.add(AuditChange.visible("statementIds", ordered(beforeStatementIds), List.of()));
            this.grantAssignments.setStatements(AccessScope.INSTANCE, IdentitySubjects.user(id), Set.of());
        }
        if (groupsChanged) {
            changes.add(AuditChange.visible("groupIds", ordered(beforeGroupIds), ordered(requestedGroupIds)));
            this.memberships.setGroupsForUser(AccessScope.INSTANCE, id, requestedGroupIds);
        }

        if (changes.isEmpty()) {
            return new IdentityProvisioningResult<>(id, IdentityProvisioningResult.Change.UNCHANGED);
        }

        this.audits.record(ENTITY_TYPE, id, AuditOperation.UPDATE, () -> List.copyOf(changes));
        return new IdentityProvisioningResult<>(id, IdentityProvisioningResult.Change.UPDATED);
    }

    private Set<UUID> withGlobal(Collection<UUID> groupIds) {
        Set<UUID> all = new HashSet<>(groupIds);
        all.add(
            this.groups
                .globalGroupId()
                .orElseThrow(() -> new IdentityProvisioningException("The Global Group is not installed"))
        );
        return Set.copyOf(all);
    }

    private boolean deleteUserInTransaction(String username) {
        User existing;
        try {
            existing = this.users.findByUsernameForUpdate(username).orElse(null);
        } catch (UserRuleViolation exception) {
            throw provisioningFailure(exception);
        }
        if (existing == null || existing.status() == UserStatus.RETAINED) {
            return false;
        }

        try {
            existing.requireManagedDeletionAllowed();
            this.deletion.delete(existing, this.clock.instant());
        } catch (UserRuleViolation exception) {
            throw provisioningFailure(exception);
        }
        return true;
    }

    private static List<String> ordered(Collection<UUID> ids) {
        return ids.stream().sorted().map(UUID::toString).toList();
    }

    private static RuntimeException provisioningFailure(UserRuleViolation exception) {
        return switch (exception.reason()) {
            case SYSTEM_INITIAL_PASSWORD_REQUIRED, SYSTEM_USER_DELETION_FORBIDDEN -> new IdentityProvisioningException(
                exception.detail()
            );
            default -> new UserException(UserException.Type.INVALID_INPUT, exception.detail(), exception);
        };
    }
}
