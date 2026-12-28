package io.taskmigo.identity.group.application.api;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.identity.group.GroupInfo;
import io.taskmigo.query.ListQuerySpec;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Defines published runtime Group use cases.
///
/// A Group of another access scope reads the same as one that does not exist. The changes trust their caller; those
/// that people request go through {@link GroupManagementService}, which also checks what they may give.
public interface GroupService {
    OffsetPage<GroupInfo> list(
        AccessScope accessScope,
        int page,
        int perPage,
        ListQuerySpec<GroupInfo> query,
        ObjectAuthorizationPredicate<GroupInfo> authorization
    );

    /// Returns one Group with its children. Fails with NOT_FOUND without disclosure when it is not authorized.
    GroupInfo read(AccessScope accessScope, UUID groupId, ObjectAuthorizationPredicate<GroupInfo> authorization);

    UUID create(
        AccessScope accessScope,
        @Nullable String code,
        @Nullable String displayName,
        @Nullable String description,
        @Nullable Collection<UUID> childGroupIds,
        @Nullable Collection<UUID> roleIds
    );

    /// Rejects ids that are not Groups of the access scope.
    void requireGroups(AccessScope accessScope, Collection<UUID> ids);

    /// Returns the named Groups only, without their children, ordered by display name.
    List<GroupInfo> groupsByIds(Collection<UUID> ids);

    /// Returns the installed Global Group, which every User belongs to, or nothing while it is not installed.
    Optional<UUID> globalGroupId();

    /// Returns every Group of the access scope.
    Set<UUID> ownedGroups(AccessScope accessScope);

    /// Returns the Groups of the access scope among the ids.
    Set<UUID> ownedGroups(AccessScope accessScope, Collection<UUID> ids);

    /// Returns the existing Groups of the access scope among the codes.
    List<GroupInfo> groupsByCodes(AccessScope accessScope, Collection<String> codes);

    void setChildGroups(AccessScope accessScope, UUID parentGroupId, Collection<UUID> childGroupIds);

    /// Returns the Role ids assigned directly to the Group, excluding Roles it only inherits.
    Set<UUID> roleIds(UUID groupId);

    void setRoles(AccessScope accessScope, UUID groupId, Collection<UUID> roleIds);
}
