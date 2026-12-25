package io.taskmigo.authorization.role.application.api;

import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import java.util.Collection;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Defines the application contract for Role-to-Statement assignment use cases.
public interface RoleAuthorizationService {
    /// Replaces the Statements of a Role. Fails when the product installed the Role.
    void setStatements(UUID roleId, Collection<UUID> statementIds);

    /// Deletes a Statement and its assignments. Fails when a Role that the product installed has it.
    void deleteStatement(UUID statementId);

    /// Creates a Statement and adds it to Roles, keeping the Statements they already have. Fails as a whole,
    /// also when the product installed one of the Roles.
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
