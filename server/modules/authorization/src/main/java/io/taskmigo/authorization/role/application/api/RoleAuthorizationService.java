package io.taskmigo.authorization.role.application.api;

import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import java.util.Collection;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Defines the application contract for Role-to-Statement assignment use cases.
public interface RoleAuthorizationService {
    void setStatements(UUID roleId, Collection<UUID> statementIds);

    /// Creates a Statement and adds it to Roles, keeping the Statements they already have. Fails as a whole.
    ///
    /// @return the id of the new Statement
    UUID createStatement(
        @Nullable String code,
        @Nullable String description,
        @Nullable Effect effect,
        @Nullable Scope scope,
        @Nullable String method,
        @Nullable String path,
        @Nullable String policy,
        Collection<UUID> roleIds
    );
}
