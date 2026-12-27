package io.taskmigo.authorization.statement.application;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.query.ListQuerySpec;
import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/// Reads Statement projections and existence state without hydrating mutation aggregates.
public interface StatementQueryRepository {
    /// Returns the Statements among the ids that belong to the access scope.
    Set<UUID> owned(AccessScope accessScope, Collection<UUID> ids);

    /// Returns whether every Statement exists and belongs to the access scope.
    boolean containsAll(AccessScope accessScope, Collection<UUID> ids);

    List<StatementInfo> findByIds(Collection<UUID> ids);

    /// Returns the Statements of the access scope whose condition calls a function that returns Roles.
    List<StatementInfo> askingForRoles(AccessScope accessScope);

    OffsetPage<StatementInfo> list(
        AccessScope accessScope,
        int page,
        int perPage,
        ListQuerySpec<StatementInfo> query,
        ObjectAuthorizationPredicate<StatementInfo> authorization
    );
}
