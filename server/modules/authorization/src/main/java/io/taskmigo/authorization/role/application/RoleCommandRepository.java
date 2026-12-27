package io.taskmigo.authorization.role.application;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.role.domain.Role;
import io.taskmigo.authorization.role.domain.RoleCode;
import java.util.Optional;
import java.util.UUID;

/// Persists canonical Role aggregate state for command use cases.
public interface RoleCommandRepository {
    /// Returns the Role when it belongs to the access scope.
    Optional<Role> find(AccessScope accessScope, UUID id);

    Optional<Role> findByCode(AccessScope accessScope, RoleCode code);

    void save(Role role);

    void delete(Role role);
}
