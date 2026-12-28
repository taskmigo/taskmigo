package io.taskmigo.identity.group.application;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.identity.group.GroupInfo;
import io.taskmigo.identity.group.domain.Group;
import io.taskmigo.query.ListQuerySpec;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/// Reads Group projections and existence state without hydrating mutation aggregates.
public interface GroupQueryRepository {
    boolean exists(UUID id);

    /// Returns whether every Group exists and belongs to the access scope.
    boolean containsAll(AccessScope accessScope, Collection<UUID> ids);

    /// Returns every Group of the access scope.
    Set<UUID> ownedBy(AccessScope accessScope);

    /// Returns the Groups among the ids that belong to the access scope.
    Set<UUID> owned(AccessScope accessScope, Collection<UUID> ids);

    /// Returns the Group only when Object Authorization allows reading it.
    Optional<GroupInfo> findForRead(
        AccessScope accessScope,
        UUID id,
        ObjectAuthorizationPredicate<GroupInfo> authorization
    );

    /// Returns the Group only when Object Authorization allows updating it.
    Optional<Group> findForUpdate(
        AccessScope accessScope,
        UUID id,
        ObjectAuthorizationPredicate<GroupInfo> authorization
    );

    /// Returns the Group only when Object Authorization allows deleting it.
    Optional<Group> findForDelete(
        AccessScope accessScope,
        UUID id,
        ObjectAuthorizationPredicate<GroupInfo> authorization
    );

    List<GroupInfo> findByIds(Collection<UUID> ids);

    List<GroupInfo> findByCodes(AccessScope accessScope, Collection<String> codes);

    OffsetPage<GroupInfo> list(
        AccessScope accessScope,
        int page,
        int perPage,
        ListQuerySpec<GroupInfo> query,
        ObjectAuthorizationPredicate<GroupInfo> authorization
    );
}
