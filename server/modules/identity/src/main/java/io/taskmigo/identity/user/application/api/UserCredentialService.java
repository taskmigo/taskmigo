package io.taskmigo.identity.user.application.api;

import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.identity.user.UserInfo;
import java.util.UUID;

/// Trusted application boundary for authorized password replacement. Password encoding and proof verification
/// are owned by the authentication adapter; encoded passwords never become query or authorization fields.
public interface UserCredentialService {
    void requireTarget(UUID actorId, UUID userId, ObjectAuthorizationPredicate<UserInfo> authorization);

    void setPassword(
        UUID actorId,
        UUID userId,
        ObjectAuthorizationPredicate<UserInfo> authorization,
        String encodedPassword,
        boolean changeRequired
    );

    /// Completes only a verified temporary credential at its original persisted revision.
    void completeTemporaryPassword(UUID userId, long expectedRevision, String encodedPassword);
}
