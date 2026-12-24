package io.taskmigo.authorization.role.application.api;

import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.authorization.role.RoleInfo;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.query.ListQuerySpec;
import io.taskmigo.query.QueryPredicate;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Defines the application contract for Role use cases.
public interface RoleService {
    UUID createRole(
        @Nullable String code,
        @Nullable String displayName,
        @Nullable String description,
        @Nullable Collection<UUID> childRoleIds
    );

    /// Returns one Role with its children. Fails with NOT_FOUND without disclosure when it is not authorized.
    RoleInfo readRole(UUID roleId, ObjectAuthorizationPredicate<RoleInfo> authorization);

    /// Returns the Statement ids assigned directly to each existing Role, by Role id.
    Map<UUID, Set<UUID>> statementIds(Collection<UUID> roleIds);

    void requireRoles(Collection<UUID> ids);

    /// Returns the named Roles only, without their descendants, ordered by display name.
    List<RoleInfo> rolesByIds(Collection<UUID> ids);

    /// Returns the existing Roles among the codes.
    List<RoleInfo> rolesByCodes(Collection<String> codes);

    OffsetPage<RoleInfo> listRoles(
        int page,
        int perPage,
        ListQuerySpec<RoleInfo> query,
        ObjectAuthorizationPredicate<RoleInfo> authorization
    );

    default OffsetPage<RoleInfo> listRoles(
        int page,
        int perPage,
        QueryPredicate<RoleInfo> filter,
        ObjectAuthorizationPredicate<RoleInfo> authorization
    ) {
        return this.listRoles(page, perPage, new ListQuerySpec<>(filter), authorization);
    }

    void setChildRoles(UUID parentRoleId, Collection<UUID> childRoleIds);
    List<RoleInfo> descendantRoles(UUID roleId);
    List<RoleInfo> effectiveRoles(Collection<UUID> roleIds);
}
