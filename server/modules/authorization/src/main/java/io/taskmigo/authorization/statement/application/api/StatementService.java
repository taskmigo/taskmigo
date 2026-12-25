package io.taskmigo.authorization.statement.application.api;

import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.query.ListQuerySpec;
import io.taskmigo.query.QueryPredicate;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Defines the application contract for Statement use cases.
public interface StatementService {
    UUID create(
        @Nullable String code,
        @Nullable String description,
        @Nullable Effect effect,
        @Nullable Scope scope,
        @Nullable String method,
        @Nullable String path,
        @Nullable String policy
    );

    /// Applies every rule of {@link #create} except code uniqueness, and stores nothing.
    ///
    /// @throws io.taskmigo.authorization.core.AuthorizationException when the Statement could not be created
    void check(
        @Nullable Effect effect,
        @Nullable Scope scope,
        @Nullable String method,
        @Nullable String path,
        @Nullable String policy
    );

    /// Deletes a Statement and its assignments, whatever has it. A request of a person goes through the Roles, which
    /// protect the Statements of installed Roles.
    void deleteStatement(UUID id);
    OffsetPage<StatementInfo> list(int page, int perPage);
    OffsetPage<StatementInfo> list(
        int page,
        int perPage,
        ListQuerySpec<StatementInfo> query,
        ObjectAuthorizationPredicate<StatementInfo> authorization
    );

    default OffsetPage<StatementInfo> list(
        int page,
        int perPage,
        QueryPredicate<StatementInfo> filter,
        ObjectAuthorizationPredicate<StatementInfo> authorization
    ) {
        return this.list(page, perPage, new ListQuerySpec<>(filter), authorization);
    }

    void requireStatements(Collection<UUID> ids);

    /// Returns the existing Statements among the ids, ordered by code.
    List<StatementInfo> statementsByIds(Collection<UUID> ids);
}
