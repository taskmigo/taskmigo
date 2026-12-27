package io.taskmigo.authorization.role.application.api;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.delegation.AccessDelegation;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.authorization.role.RoleInfo;
import java.util.Collection;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Lets people create, change and delete Roles, recording each change in the audit log.
///
/// Changing and deleting fail with NOT_FOUND without disclosure when the target is not authorized, and with CONFLICT
/// when the product installed the Role. Every change fails when it gives more than its caller may give.
public interface RoleManagementService {
    UUID create(
        AccessScope accessScope,
        @Nullable String code,
        @Nullable String displayName,
        @Nullable String description,
        @Nullable Collection<UUID> childRoleIds,
        @Nullable Collection<UUID> statementIds,
        AccessDelegation delegation
    );

    /// Applies the requested state to a Role.
    ///
    /// A `null` argument leaves that part unchanged, a blank description clears it, and a present collection replaces
    /// the current assignments.
    void update(
        AccessScope accessScope,
        UUID roleId,
        ObjectAuthorizationPredicate<RoleInfo> authorization,
        @Nullable String displayName,
        @Nullable String description,
        @Nullable Collection<UUID> childRoleIds,
        @Nullable Collection<UUID> statementIds,
        AccessDelegation delegation
    );

    /// Deletes a Role with its assignments and hierarchy links. Its child Roles and Statements stay.
    void delete(
        AccessScope accessScope,
        UUID roleId,
        ObjectAuthorizationPredicate<RoleInfo> authorization,
        AccessDelegation delegation
    );
}
