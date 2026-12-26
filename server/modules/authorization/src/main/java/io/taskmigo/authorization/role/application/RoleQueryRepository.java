package io.taskmigo.authorization.role.application;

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
    boolean containsAll(Collection<UUID> ids);

    /// Returns the Role only when Object Authorization allows reading it.
    Optional<RoleInfo> findForRead(UUID id, ObjectAuthorizationPredicate<RoleInfo> authorization);

    /// Returns the Role only when Object Authorization allows updating it.
    Optional<Role> findForUpdate(UUID id, ObjectAuthorizationPredicate<RoleInfo> authorization);

    /// Returns the Role only when Object Authorization allows deleting it.
    Optional<Role> findForDelete(UUID id, ObjectAuthorizationPredicate<RoleInfo> authorization);

    /// Returns whether a Role that the product installed has the Statement directly.
    boolean installedRoleHas(UUID statementId);

    /// Returns the Statement ids assigned directly to the Roles, by Role id.
    Map<UUID, Set<UUID>> statementIdsByRole(Collection<UUID> ids);

    OffsetPage<RoleInfo> list(
        int page,
        int perPage,
        ListQuerySpec<RoleInfo> query,
        ObjectAuthorizationPredicate<RoleInfo> authorization
    );

    default OffsetPage<RoleInfo> list(
        int page,
        int perPage,
        QueryPredicate<RoleInfo> filter,
        ObjectAuthorizationPredicate<RoleInfo> authorization
    ) {
        return this.list(page, perPage, new ListQuerySpec<>(filter), authorization);
    }

    List<RoleInfo> findByIds(Collection<UUID> ids);

    List<RoleInfo> findByCodes(Collection<String> codes);
}
