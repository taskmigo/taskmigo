package io.taskmigo.identity.user.application;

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
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.identity.authorization.IdentitySubjects;
import io.taskmigo.identity.membership.application.api.MembershipService;
import io.taskmigo.identity.user.GrantHolder;
import io.taskmigo.identity.user.ScopedGrants;
import io.taskmigo.identity.user.UserException;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.identity.user.application.api.ScopedGrantService;
import io.taskmigo.identity.user.domain.User;
import io.taskmigo.query.ListQuerySpec;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.transaction.annotation.Transactional;

/// Coordinates the grants of a User in one Organization or Project as one audited application transaction.
@Transactional
public class ScopedGrantApplicationService implements ScopedGrantService {

    private final UserQueryRepository users;
    private final SubjectGrantQueryService grantQueries;
    private final SubjectGrantAssignmentService grantAssignments;
    private final MembershipService memberships;
    private final AccessInventory access;
    private final AuditRecorder audits;

    public ScopedGrantApplicationService(
        UserQueryRepository users,
        SubjectGrantQueryService grantQueries,
        SubjectGrantAssignmentService grantAssignments,
        MembershipService memberships,
        AccessInventory access,
        AuditRecorder audits
    ) {
        this.users = users;
        this.grantQueries = grantQueries;
        this.grantAssignments = grantAssignments;
        this.memberships = memberships;
        this.access = access;
        this.audits = audits;
    }

    @Transactional(readOnly = true)
    @Override
    public OffsetPage<GrantHolder> list(
        AccessScope accessScope,
        int page,
        int perPage,
        ListQuerySpec<UserInfo> query,
        ObjectAuthorizationPredicate<UserInfo> authorization
    ) {
        requireOwned(accessScope);
        Map<UUID, Set<UUID>> roles = this.grantQueries.roleIdsBySubject(accessScope, IdentitySubjects.USER);
        Map<UUID, Set<UUID>> groups = this.memberships.groupsByUser(accessScope);
        Set<UUID> holders = new HashSet<>(roles.keySet());
        holders.addAll(groups.keySet());
        OffsetPage<UserInfo> users = this.users.listForGrants(holders, page, perPage, query, authorization);
        return new OffsetPage<>(
            users
                .items()
                .stream()
                .map(user ->
                    new GrantHolder(
                        user,
                        new ScopedGrants(
                            user.id(),
                            roles.getOrDefault(user.id(), Set.of()),
                            groups.getOrDefault(user.id(), Set.of())
                        )
                    )
                )
                .toList(),
            users.totalItems(),
            users.totalPages()
        );
    }

    // Not read-only: the User repository locks the row (FOR NO KEY UPDATE), which PostgreSQL rejects in read-only mode.
    @Override
    public ScopedGrants read(
        AccessScope accessScope,
        UUID userId,
        ObjectAuthorizationPredicate<UserInfo> authorization
    ) {
        requireOwned(accessScope);
        this.users
            .findForGrantsRead(userId, authorization)
            .filter(User::mayReceiveScopedGrants)
            .orElseThrow(ScopedGrantApplicationService::notFound);
        return this.grants(accessScope, userId);
    }

    @Override
    public void replace(
        AccessScope accessScope,
        UUID actorId,
        UUID userId,
        ObjectAuthorizationPredicate<UserInfo> authorization,
        @Nullable Collection<UUID> roleIds,
        @Nullable Collection<UUID> groupIds,
        AccessDelegation delegation
    ) {
        requireOwned(accessScope);
        this.access.lock(accessScope);
        this.users
            .findForGrantsUpdate(userId, authorization)
            .filter(User::mayReceiveScopedGrants)
            .filter(user -> !user.id().equals(actorId))
            .orElseThrow(ScopedGrantApplicationService::notFound);

        SubjectRef subject = IdentitySubjects.user(userId);
        AccessState before = this.access.ofUser(userId);
        ScopedGrants current = this.grants(accessScope, userId);
        AuditChanges changes = AuditChanges.builder();
        if (roleIds != null) {
            this.grantAssignments.setRoles(accessScope, subject, Set.copyOf(roleIds));
            changes.changed("roleIds", ordered(current.roleIds()), ordered(roleIds));
        }
        if (groupIds != null) {
            this.memberships.setGroupsForUser(accessScope, userId, Set.copyOf(groupIds));
            changes.changed("groupIds", ordered(current.groupIds()), ordered(groupIds));
        }
        List<AuditChange> recorded = changes.build();
        if (!recorded.isEmpty()) {
            delegation.require(new AccessChange(accessScope, before, this.access.ofUser(userId)));
            this.audits.record("user", userId, AuditOperation.UPDATE, () ->
                AccessScopeAudit.with(accessScope, recorded)
            );
        }
    }

    private ScopedGrants grants(AccessScope accessScope, UUID userId) {
        return new ScopedGrants(
            userId,
            this.grantQueries.roleIds(accessScope, IdentitySubjects.user(userId)),
            this.memberships.groupsForUser(accessScope, userId)
        );
    }

    /// In the Instance, grants belong to the User and change with them.
    private static void requireOwned(AccessScope accessScope) {
        if (accessScope.isInstance()) {
            throw new IllegalArgumentException("Grants of the Instance change with the User");
        }
    }

    private static UserException notFound() {
        return new UserException(UserException.Type.NOT_FOUND, "User not found");
    }

    private static List<String> ordered(Collection<UUID> ids) {
        return ids.stream().distinct().sorted().map(UUID::toString).toList();
    }
}
