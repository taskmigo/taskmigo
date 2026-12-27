package io.taskmigo.identity.user.application.api;

import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.identity.user.AuthenticationInfo;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.query.ListQuerySpec;
import io.taskmigo.query.QueryPredicate;
import java.util.Collection;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/// Defines the published User application API for queries, lifecycle, and direct grant assignments.
public interface UserService {
    UserInfo require(UUID id);
    Optional<UserInfo> find(UUID id);
    Optional<UserInfo> findByUsername(String username);
    /// Returns the names under which other users see these Users.
    ///
    /// A User without an entry no longer has a name to show, because the account was erased or never existed.
    Map<UUID, String> displayNames(Collection<UUID> ids);

    /// Returns one User the caller's Object Authorization allows reading, or fails with NOT_FOUND without disclosure.
    UserInfo read(UUID id, ObjectAuthorizationPredicate<UserInfo> authorization);

    /// Requires that the caller's Object Authorization lets it read the Effective Statements of this User.
    void requireEffectiveStatementsTarget(UUID id, ObjectAuthorizationPredicate<UserInfo> authorization);

    Optional<AuthenticationInfo> findForAuthentication(String username);
    Optional<AuthenticationInfo> findForAuthentication(UUID id);
    OffsetPage<UserInfo> list(
        int page,
        int perPage,
        ListQuerySpec<UserInfo> query,
        ObjectAuthorizationPredicate<UserInfo> authorization
    );

    default OffsetPage<UserInfo> list(
        int page,
        int perPage,
        QueryPredicate<UserInfo> filter,
        ObjectAuthorizationPredicate<UserInfo> authorization
    ) {
        return this.list(page, perPage, new ListQuerySpec<>(filter), authorization);
    }

    /// Returns the Roles that the User has directly in the Instance.
    Set<UUID> roleIds(UUID userId);

    /// Replaces the Roles that the User has directly in the Instance. The caller is trusted: a request of a person changes
    /// them with {@link UserUpdateService}, which decides whether that person may give the Roles.
    void setRoles(UUID userId, Collection<UUID> roleIds);

    void delete(UUID userId, ObjectAuthorizationPredicate<UserInfo> authorization);
}
