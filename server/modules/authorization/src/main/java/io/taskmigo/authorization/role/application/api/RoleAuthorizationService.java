package io.taskmigo.authorization.role.application.api;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.delegation.AccessDelegation;
import io.taskmigo.authorization.statement.StatementDefinition;
import java.util.Collection;
import java.util.UUID;

/// Defines the application contract for Role-to-Statement assignment use cases of people.
///
/// Every change fails when it gives more than its caller may give.
public interface RoleAuthorizationService {
    /// Replaces the Statements of a Role. Fails when the product installed the Role.
    void setStatements(
        AccessScope accessScope,
        UUID roleId,
        Collection<UUID> statementIds,
        AccessDelegation delegation
    );

    /// Deletes a Statement and its assignments. Fails when a Role that the product installed has it.
    void deleteStatement(AccessScope accessScope, UUID statementId, AccessDelegation delegation);

    /// Creates a Statement and adds it to Roles, keeping the Statements they already have. Fails as a whole,
    /// also when the product installed one of the Roles.
    ///
    /// @return the id of the new Statement
    UUID createStatement(
        AccessScope accessScope,
        StatementDefinition definition,
        Collection<UUID> roleIds,
        AccessDelegation delegation
    );
}
