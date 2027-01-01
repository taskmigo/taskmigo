package io.taskmigo.identity.user.application.api;

import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.identity.user.UserInfo;
import java.util.UUID;
import java.util.function.Supplier;

/// Trusted application boundary for authorized password replacement. Password encoding and proof verification
/// are owned by the authentication adapter; encoded passwords never become query or authorization fields.
public interface UserCredentialService {
    void requireTarget(UUID actorId, UUID userId, ObjectAuthorizationPredicate<UserInfo> authorization);

    /// Holds the row of the acting User until the caller's transaction ends and reports whether the account as stored now
    /// still permits normal authentication at this credential revision. Call it only while a password is being set.
    boolean holdAuthenticatingActor(UUID actorId, long credentialRevision);

    /// Replaces the password while no other change of access in the Instance can happen.
    ///
    /// @param authorization decides the actor's access again, and is read only after concurrent changes of access
    ///     are shut out. It throws when the actor may no longer set this password.
    void setPassword(
        UUID actorId,
        UUID userId,
        Supplier<ObjectAuthorizationPredicate<UserInfo>> authorization,
        String encodedPassword,
        boolean changeRequired
    );

    /// Completes only a verified temporary credential at its original persisted revision.
    void completeTemporaryPassword(UUID userId, long expectedRevision, String encodedPassword);
}
