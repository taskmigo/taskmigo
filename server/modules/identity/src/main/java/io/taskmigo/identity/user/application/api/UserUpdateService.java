package io.taskmigo.identity.user.application.api;

import io.taskmigo.authorization.delegation.AccessDelegation;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.identity.user.UserInfo;
import java.util.Collection;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Updates a User's profile together with its direct Role and Group assignments as one application use case.
public interface UserUpdateService {
    /// Applies the requested state to a User the caller's Object Authorization allows updating.
    ///
    /// A `null` argument leaves that part unchanged; a present collection replaces the current assignments. Fails with
    /// NOT_FOUND without disclosure when the target is not authorized, and rejects retained Users. The Roles and Groups are
    /// those of the Instance, and the caller must be allowed to give what the User gains.
    void update(
        UUID userId,
        ObjectAuthorizationPredicate<UserInfo> authorization,
        @Nullable Set<String> emails,
        @Nullable String firstName,
        @Nullable String lastName,
        @Nullable Collection<UUID> roleIds,
        @Nullable Collection<UUID> groupIds,
        AccessDelegation delegation
    );
}
