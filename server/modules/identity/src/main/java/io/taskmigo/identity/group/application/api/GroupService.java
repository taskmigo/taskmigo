package io.taskmigo.identity.group.application.api;

import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.identity.group.GroupInfo;
import io.taskmigo.query.ListQuerySpec;
import io.taskmigo.query.QueryPredicate;
import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Defines published runtime Group use cases.
public interface GroupService {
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

    /// Returns one Group with its children. Fails with NOT_FOUND without disclosure when it is not authorized.
    GroupInfo read(UUID groupId, ObjectAuthorizationPredicate<GroupInfo> authorization);

    UUID create(@Nullable String code, @Nullable String displayName, @Nullable String description);

    UUID create(
        @Nullable String code,
        @Nullable String displayName,
        @Nullable String description,
        @Nullable Collection<UUID> childGroupIds,
        @Nullable Collection<UUID> roleIds
    );

    void requireGroups(Collection<UUID> ids);

    /// Returns the named Groups only, without their children, ordered by display name.
    List<GroupInfo> groupsByIds(Collection<UUID> ids);

    /// Returns the existing Groups among the codes.
    List<GroupInfo> groupsByCodes(Collection<String> codes);

    void setChildGroups(UUID parentGroupId, Collection<UUID> childGroupIds);

    /// Returns the Role ids assigned directly to the Group, excluding Roles it only inherits.
    Set<UUID> roleIds(UUID groupId);

    void setRoles(UUID groupId, Collection<UUID> roleIds);
}
