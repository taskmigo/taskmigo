package io.taskmigo.identity.user.application;

import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.identity.user.AuthenticationInfo;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.identity.user.domain.User;
import io.taskmigo.query.ListQuerySpec;
import io.taskmigo.query.QueryPredicate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/// Reads User projections and resolves authorized mutation targets for application use cases.
public interface UserQueryRepository {
    Optional<UserInfo> find(UUID id);

    /// Finds the Users among these identities that still have a profile.
    List<UserInfo> findAll(Collection<UUID> ids);

    Optional<UserInfo> findByUsername(String username);
    Optional<User> findForDelete(UUID id, ObjectAuthorizationPredicate<UserInfo> authorization);
    /// Resolves and locks a User whose grants in an access scope are read.
    Optional<User> findForGrantsRead(UUID id, ObjectAuthorizationPredicate<UserInfo> authorization);

    Optional<User> findForManagingOrganization(UUID id, ObjectAuthorizationPredicate<UserInfo> authorization);

    /// Resolves and locks a User whose grants in an access scope change.
    Optional<User> findForGrantsUpdate(UUID id, ObjectAuthorizationPredicate<UserInfo> authorization);
    Optional<User> findForUpdate(UUID id, ObjectAuthorizationPredicate<UserInfo> authorization);
    Optional<User> findForPassword(UUID id, ObjectAuthorizationPredicate<UserInfo> authorization);
    Optional<UserInfo> findForRead(UUID id, ObjectAuthorizationPredicate<UserInfo> authorization);
    Optional<UserInfo> findForEffectiveStatements(UUID id, ObjectAuthorizationPredicate<UserInfo> authorization);
    Optional<AuthenticationInfo> findForAuthentication(String username);
    Optional<AuthenticationInfo> findForAuthentication(UUID id);
    boolean exists(UUID id);

    /// Lists the Users among these identities who can have grants in an Organization or a Project.
    OffsetPage<UserInfo> listForGrants(
        Collection<UUID> ids,
        int page,
        int perPage,
        ListQuerySpec<UserInfo> query,
        ObjectAuthorizationPredicate<UserInfo> authorization
    );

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
}
