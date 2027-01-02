package io.taskmigo.identity.user.application;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.audit.model.AuditChange;
import io.taskmigo.audit.model.AuditOperation;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.delegation.AccessState;
import io.taskmigo.authorization.delegation.application.api.AccessInventory;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.authorization.subject.SubjectRef;
import io.taskmigo.authorization.subject.application.api.SubjectGrantQueryService;
import io.taskmigo.identity.authorization.IdentitySubjects;
import io.taskmigo.identity.group.application.api.GroupService;
import io.taskmigo.identity.membership.application.api.MembershipService;
import io.taskmigo.identity.user.UserException;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.identity.user.application.api.UserManagingOrganizationService;
import io.taskmigo.identity.user.application.internal.UserCommandService;
import io.taskmigo.identity.user.domain.User;
import io.taskmigo.identity.user.domain.UserRuleViolation;
import io.taskmigo.organization.application.api.OrganizationException;
import io.taskmigo.organization.application.api.WorkOwnershipService;
import io.taskmigo.organization.model.OwnershipContext;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.transaction.annotation.Transactional;

/// Sets the managing Organization of an account as one application transaction.
///
/// It locks the access of the Instance and then the User, in the order that every change of Instance access keeps, so
/// that the access which is checked stays as it is until the change is stored.
@Transactional
public class UserManagingOrganizationApplicationService implements UserManagingOrganizationService {

    private final UserQueryRepository queries;
    private final UserCommandService users;
    private final SubjectGrantQueryService grantQueries;
    private final MembershipService memberships;
    private final GroupService groups;
    private final AccessInventory access;
    private final WorkOwnershipService ownership;
    private final AuditRecorder audits;

    public UserManagingOrganizationApplicationService(
        UserQueryRepository queries,
        UserCommandService users,
        SubjectGrantQueryService grantQueries,
        MembershipService memberships,
        GroupService groups,
        AccessInventory access,
        WorkOwnershipService ownership,
        AuditRecorder audits
    ) {
        this.queries = queries;
        this.users = users;
        this.grantQueries = grantQueries;
        this.memberships = memberships;
        this.groups = groups;
        this.access = access;
        this.ownership = ownership;
        this.audits = audits;
    }

    @Override
    public void set(
        UUID userId,
        ObjectAuthorizationPredicate<UserInfo> authorization,
        @Nullable UUID organizationId,
        @Nullable UUID expectedOrganizationId
    ) {
        this.access.lock(AccessScope.INSTANCE);
        User user = this.queries
            .findForManagingOrganization(userId, authorization)
            .orElseThrow(() -> new UserException(UserException.Type.NOT_FOUND, "User not found"));
        this.requireBaselineAccess(userId);

        UUID before = user.managingOrganizationId();
        try {
            if (!user.changeManagingOrganization(organizationId)) {
                return;
            }
        } catch (UserRuleViolation violation) {
            throw new UserException(UserException.Type.UNPROCESSABLE, violation.detail(), violation);
        }
        // The aggregate is changed but not saved, so a refusal below leaves the stored account as it was.
        if (!Objects.equals(before, expectedOrganizationId)) {
            throw new UserException(
                UserException.Type.CONFLICT,
                "The managing Organization was changed by somebody else"
            );
        }
        if (organizationId != null) {
            this.requireActiveOrganization(organizationId);
        }
        this.users.save(user);
        this.audits.record("user", userId, AuditOperation.UPDATE, () ->
            List.of(AuditChange.visible("managingOrganizationId", text(before), text(organizationId)))
        );
    }

    /// Refuses an account that has, in the Instance, a Role or Statement that the Global Group does not give everybody.
    private void requireBaselineAccess(UUID userId) {
        UUID globalId = this.groups
            .globalGroupId()
            .orElseThrow(() -> new UserException(UserException.Type.CONFLICT, "The Global Group is not installed"));
        AccessState baseline = this.access.ofGroup(AccessScope.INSTANCE, IdentitySubjects.group(globalId));
        SubjectRef subject = IdentitySubjects.user(userId);
        Set<UUID> roles = new HashSet<>();
        Set<UUID> statements = new HashSet<>(this.grantQueries.statementIds(AccessScope.INSTANCE, subject));
        for (UUID roleId : this.grantQueries.roleIds(AccessScope.INSTANCE, subject)) {
            roles.add(roleId);
            this.add(this.access.ofRole(AccessScope.INSTANCE, roleId), roles, statements);
        }
        for (UUID groupId : this.memberships.groupsForUser(AccessScope.INSTANCE, userId)) {
            if (!groupId.equals(globalId)) {
                this.add(
                    this.access.ofGroup(AccessScope.INSTANCE, IdentitySubjects.group(groupId)),
                    roles,
                    statements
                );
            }
        }
        if (
            !baseline.roles().keySet().containsAll(roles) || !baseline.statements().keySet().containsAll(statements)
        ) {
            throw new UserException(
                UserException.Type.UNPROCESSABLE,
                "An account with Instance access beyond that of every User is managed by the Instance"
            );
        }
    }

    private void add(AccessState state, Set<UUID> roles, Set<UUID> statements) {
        roles.addAll(state.roles().keySet());
        statements.addAll(state.statements().keySet());
    }

    /// Keeps the Organization from being archived until the change is stored.
    private void requireActiveOrganization(UUID organizationId) {
        try {
            this.ownership.requireWritable(OwnershipContext.organization(organizationId));
        } catch (OrganizationException exception) {
            throw new UserException(
                UserException.Type.UNPROCESSABLE,
                "The Organization is unknown or archived",
                exception
            );
        }
    }

    private static @Nullable String text(@Nullable UUID id) {
        return id == null ? null : id.toString();
    }
}
