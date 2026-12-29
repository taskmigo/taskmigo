package io.taskmigo.authorization.role.application;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.authorization.role.RoleInfo;
import io.taskmigo.authorization.role.domain.Role;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.query.ListQuerySpec;
import io.taskmigo.query.QueryPredicate;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/// Reads Role projections and existence state without hydrating command aggregates.
public interface RoleQueryRepository {
    /// Returns every Role of the access scope.
    Set<UUID> ownedBy(AccessScope accessScope);

    /// Returns the Roles among the ids that belong to the access scope.
    Set<UUID> owned(AccessScope accessScope, Collection<UUID> ids);

    /// Returns whether every Role exists and belongs to the access scope.
    boolean containsAll(AccessScope accessScope, Collection<UUID> ids);

    /// Returns the Role only when Object Authorization allows reading it.
    Optional<RoleInfo> findForRead(
        AccessScope accessScope,
        UUID id,
        ObjectAuthorizationPredicate<RoleInfo> authorization
    );

    /// Returns the Role only when Object Authorization allows updating it.
    Optional<Role> findForUpdate(
        AccessScope accessScope,
        UUID id,
        ObjectAuthorizationPredicate<RoleInfo> authorization
    );

    /// Returns the Role only when Object Authorization allows deleting it.
    Optional<Role> findForDelete(
        AccessScope accessScope,
        UUID id,
        ObjectAuthorizationPredicate<RoleInfo> authorization
    );

    /// Returns whether any Role has the Statement directly.
    boolean anyRoleHas(UUID statementId);

    /// Returns whether a Role that the product installed has the Statement directly.
    boolean installedRoleHas(UUID statementId);

    /// Returns the Statement ids assigned directly to the Roles, by Role id.
    Map<UUID, Set<UUID>> statementIdsByRole(Collection<UUID> ids);

    OffsetPage<RoleInfo> list(
        AccessScope accessScope,
        int page,
        int perPage,
        ListQuerySpec<RoleInfo> query,
        ObjectAuthorizationPredicate<RoleInfo> authorization
    );

    default OffsetPage<RoleInfo> list(
        AccessScope accessScope,
        int page,
        int perPage,
        QueryPredicate<RoleInfo> filter,
        ObjectAuthorizationPredicate<RoleInfo> authorization
    ) {
        return this.list(accessScope, page, perPage, new ListQuerySpec<>(filter), authorization);
    }

    List<RoleInfo> findByIds(Collection<UUID> ids);

    List<RoleInfo> findByCodes(AccessScope accessScope, Collection<String> codes);
}
