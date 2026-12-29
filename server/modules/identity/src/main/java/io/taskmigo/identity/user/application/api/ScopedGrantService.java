package io.taskmigo.identity.user.application.api;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.delegation.AccessDelegation;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.identity.user.GrantHolder;
import io.taskmigo.identity.user.ScopedGrants;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.query.ListQuerySpec;
import java.util.Collection;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Reads and changes what Users have in an Organization or a Project.
///
/// Only an ACTIVE User other than the System User can have something there. Any other identity, one that the caller's
/// Object Authorization refuses, and a change of one's own grants fail with NOT_FOUND without disclosure.
public interface ScopedGrantService {
    /// Lists the Users who have a Role or a Group there directly, with what they have.
    OffsetPage<GrantHolder> list(
        AccessScope accessScope,
        int page,
        int perPage,
        ListQuerySpec<UserInfo> query,
        ObjectAuthorizationPredicate<UserInfo> authorization
    );

    ScopedGrants read(AccessScope accessScope, UUID userId, ObjectAuthorizationPredicate<UserInfo> authorization);

    /// Replaces the direct Roles or Groups of the User in the access scope. A `null` argument leaves that part unchanged.
    /// The profile of the User and what they have elsewhere stay.
    ///
    /// @param actorId who asks for the change; nobody changes their own grants, whatever their Statements say
    void replace(
        AccessScope accessScope,
        UUID actorId,
        UUID userId,
        ObjectAuthorizationPredicate<UserInfo> authorization,
        @Nullable Collection<UUID> roleIds,
        @Nullable Collection<UUID> groupIds,
        AccessDelegation delegation
    );
}
