package io.taskmigo.identity.user.application;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.delegation.application.api.AccessInventory;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.identity.user.UserException;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.identity.user.UserStatus;
import io.taskmigo.identity.user.application.api.UserCredentialService;
import io.taskmigo.identity.user.application.internal.UserCommandService;
import io.taskmigo.identity.user.domain.User;
import java.util.UUID;
import java.util.function.Supplier;
import org.springframework.transaction.annotation.Transactional;

/// Resolves eligible password targets and fences replacement against the observed credential revision.
@Transactional
public class DefaultUserCredentialService implements UserCredentialService {

    private final UserQueryRepository queries;
    private final UserCommandService users;
    private final UserCredentialMutationService mutations;
    private final AccessInventory access;

    public DefaultUserCredentialService(
        UserQueryRepository queries,
        UserCommandService users,
        UserCredentialMutationService mutations,
        AccessInventory access
    ) {
        this.queries = queries;
        this.users = users;
        this.mutations = mutations;
        this.access = access;
    }

    @Override
    public void requireTarget(UUID actorId, UUID userId, ObjectAuthorizationPredicate<UserInfo> authorization) {
        this.target(actorId, userId, authorization);
    }

    @Override
    public boolean holdAuthenticatingActor(UUID actorId, long credentialRevision) {
        // #737: A deletion does not take the access lock, so only the row lock makes this read wait for it. The read
        // below reuses the locked row, which keeps the check at one query.
        return (
            this.users.lock(actorId) &&
            this.queries
                .findForAuthentication(actorId)
                .filter(actor -> actor.permitsNormalAuthentication(credentialRevision))
                .isPresent()
        );
    }

    @Override
    public void setPassword(
        UUID actorId,
        UUID userId,
        Supplier<ObjectAuthorizationPredicate<UserInfo>> authorization,
        String encodedPassword,
        boolean changeRequired
    ) {
        // #737: The actor can lose System Operator after the request was let in. The lock that the writers of Roles and
        // Groups take keeps what is decided now true until the password is stored.
        this.access.lock(AccessScope.INSTANCE);
        User target = this.target(actorId, userId, authorization.get());
        this.mutations.replace(userId, target.credential().revision(), encodedPassword, changeRequired);
    }

    @Override
    public void completeTemporaryPassword(UUID userId, long expectedRevision, String encodedPassword) {
        User target = this.users
            .findByIdForUpdate(userId)
            .filter(user -> user.status() == UserStatus.ACTIVE && !user.username().system())
            .filter(user -> user.credential().changeRequired() && user.credential().revision() == expectedRevision)
            .orElseThrow(DefaultUserCredentialService::notFound);
        this.mutations.replace(target.id(), expectedRevision, encodedPassword, false);
    }

    private User target(UUID actorId, UUID userId, ObjectAuthorizationPredicate<UserInfo> authorization) {
        if (actorId.equals(userId)) {
            throw notFound();
        }
        return this.queries
            .findForPassword(userId, authorization)
            .filter(user -> user.status() == UserStatus.ACTIVE && !user.username().system())
            .orElseThrow(DefaultUserCredentialService::notFound);
    }

    private static UserException notFound() {
        return new UserException(UserException.Type.NOT_FOUND, "User not found");
    }
}
