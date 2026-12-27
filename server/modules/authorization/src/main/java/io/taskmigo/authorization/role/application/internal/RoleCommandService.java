package io.taskmigo.authorization.role.application.internal;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.role.domain.Role;
import java.util.Collection;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Defines Access-Control-internal Role commands shared by runtime and managed provisioning paths.
public interface RoleCommandService {
    UUID createRuntime(
        AccessScope accessScope,
        @Nullable String code,
        @Nullable String displayName,
        @Nullable String description
    );

    RoleMutationResult reconcileManaged(
        AccessScope accessScope,
        @Nullable String code,
        @Nullable String displayName,
        @Nullable String description,
        Collection<UUID> statementIds
    );

    Optional<Role> findByCode(AccessScope accessScope, @Nullable String code);

    void replaceStatements(AccessScope accessScope, UUID roleId, Collection<UUID> statementIds);

    /// Adds one Statement to the direct Statements of a Role.
    void addStatement(AccessScope accessScope, UUID roleId, UUID statementId);

    void save(Role role);

    void delete(Role role);
}
