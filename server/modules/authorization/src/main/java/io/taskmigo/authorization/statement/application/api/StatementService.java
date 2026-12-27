package io.taskmigo.authorization.statement.application.api;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.delegation.AccessDelegation;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.authorization.statement.StatementDefinition;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.query.ListQuerySpec;
import io.taskmigo.query.QueryPredicate;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

/// Defines the application contract for Statement use cases.
public interface StatementService {
    /// Creates a Statement of an access scope.
    ///
    /// @param delegation what the caller may give; creating a Statement counts as giving it
    UUID create(AccessScope accessScope, StatementDefinition definition, AccessDelegation delegation);

    /// Applies every rule of {@link #create} except code uniqueness and delegation, and stores nothing.
    ///
    /// @throws io.taskmigo.authorization.core.AuthorizationException when the Statement could not be created
    void check(StatementDefinition definition);

    /// Deletes a Statement and its assignments, whatever has it. A request of a person goes through the Roles, which
    /// protect the Statements of installed Roles.
    void deleteStatement(AccessScope accessScope, UUID id);

    OffsetPage<StatementInfo> list(
        AccessScope accessScope,
        int page,
        int perPage,
        ListQuerySpec<StatementInfo> query,
        ObjectAuthorizationPredicate<StatementInfo> authorization
    );

    default OffsetPage<StatementInfo> list(
        AccessScope accessScope,
        int page,
        int perPage,
        QueryPredicate<StatementInfo> filter,
        ObjectAuthorizationPredicate<StatementInfo> authorization
    ) {
        return this.list(accessScope, page, perPage, new ListQuerySpec<>(filter), authorization);
    }

    /// Fails unless every Statement exists and belongs to the access scope.
    void requireStatements(AccessScope accessScope, Collection<UUID> ids);

    /// Returns the existing Statements among the ids, ordered by code.
    List<StatementInfo> statementsByIds(Collection<UUID> ids);
}
