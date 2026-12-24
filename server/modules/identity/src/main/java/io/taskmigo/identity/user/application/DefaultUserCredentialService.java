package io.taskmigo.identity.user.application;

import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.identity.user.UserException;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.identity.user.UserStatus;
import io.taskmigo.identity.user.application.api.UserCredentialService;
import io.taskmigo.identity.user.application.internal.UserCommandService;
import io.taskmigo.identity.user.domain.User;
import java.util.UUID;
import org.springframework.transaction.annotation.Transactional;

/// Resolves eligible password targets and fences replacement against the observed credential revision.
@Transactional
public class DefaultUserCredentialService implements UserCredentialService {

    private final UserQueryRepository queries;
    private final UserCommandService users;
    private final UserCredentialMutationService mutations;

    public DefaultUserCredentialService(
        UserQueryRepository queries,
        UserCommandService users,
        UserCredentialMutationService mutations
    ) {
        this.queries = queries;
        this.users = users;
        this.mutations = mutations;
    }

    @Override
    public void requireTarget(UUID actorId, UUID userId, ObjectAuthorizationPredicate<UserInfo> authorization) {
        this.target(actorId, userId, authorization);
    }

    @Override
    public void setPassword(
        UUID actorId,
        UUID userId,
        ObjectAuthorizationPredicate<UserInfo> authorization,
        String encodedPassword,
        boolean changeRequired
    ) {
        User target = this.target(actorId, userId, authorization);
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
