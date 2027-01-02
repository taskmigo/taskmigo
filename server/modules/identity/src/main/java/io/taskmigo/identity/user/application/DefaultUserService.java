package io.taskmigo.identity.user.application;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.audit.model.AuditChange;
import io.taskmigo.audit.model.AuditOperation;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.authorization.subject.SubjectRef;
import io.taskmigo.authorization.subject.application.api.SubjectGrantAssignmentService;
import io.taskmigo.authorization.subject.application.api.SubjectGrantQueryService;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.identity.authorization.IdentitySubjects;
import io.taskmigo.identity.user.AuthenticationInfo;
import io.taskmigo.identity.user.UserException;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.identity.user.UserStatus;
import io.taskmigo.identity.user.application.api.UserService;
import io.taskmigo.identity.user.application.internal.UserCommandService;
import io.taskmigo.identity.user.application.internal.UserDeletionLifecycleService;
import io.taskmigo.identity.user.domain.User;
import io.taskmigo.identity.user.domain.UserRuleViolation;
import io.taskmigo.query.ListQuerySpec;
import java.time.Clock;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.transaction.annotation.Transactional;

/// Implements the User application API while serializing mutations per persisted User row.
@Transactional
public class DefaultUserService implements UserService {

    private static final String ENTITY_TYPE = "user";

    private final UserQueryRepository users;
    private final UserCommandService commands;
    private final SubjectGrantQueryService grantQueries;
    private final SubjectGrantAssignmentService grantAssignments;
    private final UserDeletionLifecycleService deletion;
    private final AuditRecorder audits;
    private final Clock clock;

    public DefaultUserService(
        UserQueryRepository users,
        UserCommandService commands,
        SubjectGrantQueryService grantQueries,
        SubjectGrantAssignmentService grantAssignments,
        UserDeletionLifecycleService deletion,
        AuditRecorder audits,
        Clock clock
    ) {
        this.users = users;
        this.commands = commands;
        this.grantQueries = grantQueries;
        this.grantAssignments = grantAssignments;
        this.deletion = deletion;
        this.audits = audits;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    @Override
    public UserInfo require(UUID id) {
        return this.users.find(id).orElseThrow(() -> new UserException(UserException.Type.NOT_FOUND, "User not found"));
    }

    // Not read-only: the User repository locks the row (FOR NO KEY UPDATE), which PostgreSQL rejects in read-only mode.
    @Override
    public UserInfo read(UUID id, ObjectAuthorizationPredicate<UserInfo> authorization) {
        return this.users.findForRead(id, authorization).orElseThrow(DefaultUserService::notFound);
    }

    @Override
    public void requireEffectiveStatementsTarget(UUID id, ObjectAuthorizationPredicate<UserInfo> authorization) {
        if (this.users.findForEffectiveStatements(id, authorization).isEmpty()) {
            throw notFound();
        }
    }

    private static UserException notFound() {
        return new UserException(UserException.Type.NOT_FOUND, "User not found");
    }

    @Override
    public Optional<UserInfo> find(UUID id) {
        return this.users.find(id);
    }

    @Transactional(readOnly = true)
    @Override
    public Map<UUID, String> displayNames(Collection<UUID> ids) {
        return this.users
            .findAll(Set.copyOf(ids))
            .stream()
            .collect(Collectors.toUnmodifiableMap(UserInfo::id, UserInfo::displayName));
    }

    @Transactional(readOnly = true)
    @Override
    public Optional<UserInfo> findByUsername(String username) {
        return this.users.findByUsername(username);
    }

    @Transactional(readOnly = true)
    @Override
    public Optional<AuthenticationInfo> findForAuthentication(String username) {
        return this.users.findForAuthentication(username);
    }

    @Transactional(readOnly = true)
    @Override
    public Optional<AuthenticationInfo> findForAuthentication(UUID id) {
        return this.users.findForAuthentication(id);
    }

    @Transactional(readOnly = true)
    @Override
    public OffsetPage<UserInfo> list(
        int page,
        int perPage,
        ListQuerySpec<UserInfo> query,
        ObjectAuthorizationPredicate<UserInfo> authorization
    ) {
        return this.users.list(page, perPage, query, authorization);
    }

    @Transactional(readOnly = true)
    @Override
    public Set<UUID> roleIds(UUID userId) {
        this.requireExisting(userId);
        return this.grantQueries.roleIds(AccessScope.INSTANCE, IdentitySubjects.user(userId));
    }

    @Override
    public void setRoles(UUID userId, Collection<UUID> roleIds) {
        this.requireMutable(this.requireLocked(userId));
        SubjectRef subject = IdentitySubjects.user(userId);
        Set<UUID> before = this.grantQueries.roleIds(AccessScope.INSTANCE, subject);
        Set<UUID> after = Set.copyOf(roleIds);
        if (before.equals(after)) {
            return;
        }

        this.grantAssignments.setRoles(AccessScope.INSTANCE, subject, after);
        this.append(userId, AuditChange.visible("roleIds", ordered(before), ordered(after)));
    }

    @Override
    public void delete(UUID userId, ObjectAuthorizationPredicate<UserInfo> authorization) {
        User target = this.requireAuthorizedDeleteTarget(userId, authorization);
        try {
            this.deletion.delete(target, this.clock.instant());
        } catch (UserRuleViolation violation) {
            throw translate(violation);
        }
    }

    private User requireAuthorizedDeleteTarget(UUID userId, ObjectAuthorizationPredicate<UserInfo> authorization) {
        return this.users
            .findForDelete(userId, authorization)
            .orElseThrow(() -> new UserException(UserException.Type.NOT_FOUND, "User not found"));
    }

    private void append(UUID userId, AuditChange change) {
        this.audits.record(ENTITY_TYPE, userId, AuditOperation.UPDATE, () -> List.of(change));
    }

    private void requireExisting(UUID userId) {
        if (!this.users.exists(userId)) {
            throw new UserException(UserException.Type.NOT_FOUND, "User not found");
        }
    }

    private User requireLocked(UUID userId) {
        User user = this.commands
            .findByIdForUpdate(userId)
            .orElseThrow(() -> new UserException(UserException.Type.NOT_FOUND, "User not found"));
        if (user.status() == UserStatus.TOMBSTONE) {
            throw new UserException(UserException.Type.NOT_FOUND, "User not found");
        }
        return user;
    }

    private void requireMutable(User user) {
        try {
            user.requireMutable();
        } catch (UserRuleViolation violation) {
            throw translate(violation);
        }
    }

    private static UserException translate(UserRuleViolation violation) {
        UserException.Type type = switch (violation.reason()) {
            case
                SYSTEM_USER_DELETION_FORBIDDEN,
                SYSTEM_USER_MANAGEMENT_FORBIDDEN,
                RETAINED_USER_READ_ONLY -> UserException.Type.CONFLICT;
            case
                REQUIRED_FIELD,
                RESERVED_SYSTEM_USERNAME,
                SYSTEM_INITIAL_PASSWORD_REQUIRED -> UserException.Type.INVALID_INPUT;
        };
        return new UserException(type, violation.detail(), violation);
    }

    private static List<String> ordered(Collection<UUID> ids) {
        return ids.stream().sorted().map(UUID::toString).toList();
    }
}
