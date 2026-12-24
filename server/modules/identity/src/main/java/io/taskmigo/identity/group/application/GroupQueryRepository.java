package io.taskmigo.identity.group.application;

import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.identity.group.GroupInfo;
import io.taskmigo.query.ListQuerySpec;
import io.taskmigo.query.QueryPredicate;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

/// Reads Group projections and existence state without hydrating mutation aggregates.
public interface GroupQueryRepository {
    boolean exists(UUID id);

    boolean containsAll(Collection<UUID> ids);

    List<GroupInfo> findByIds(Collection<UUID> ids);

    List<GroupInfo> findByCodes(Collection<String> codes);

    OffsetPage<GroupInfo> list(
        int page,
        int perPage,
        ListQuerySpec<GroupInfo> query,
        ObjectAuthorizationPredicate<GroupInfo> authorization
    );

    default OffsetPage<GroupInfo> list(
        int page,
        int perPage,
        QueryPredicate<GroupInfo> filter,
        ObjectAuthorizationPredicate<GroupInfo> authorization
    ) {
        return this.list(page, perPage, new ListQuerySpec<>(filter), authorization);
    }
}
