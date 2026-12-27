package io.taskmigo.identity.group.application.api;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.delegation.AccessDelegation;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.identity.group.GroupInfo;
import java.util.Collection;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Lets people create, change and delete Groups, recording each change in the audit log.
///
/// Changing and deleting fail with NOT_FOUND without disclosure when the target is not authorized, and with CONFLICT
/// when the product installed the Group. A Group of another access scope is not found. A change that gives more access
/// than the caller may give is refused as a whole.
public interface GroupManagementService {
    UUID create(
        AccessScope accessScope,
        @Nullable String code,
        @Nullable String displayName,
        @Nullable String description,
        @Nullable Collection<UUID> childGroupIds,
        @Nullable Collection<UUID> roleIds,
        AccessDelegation delegation
    );

    /// Applies the requested state to a Group.
    ///
    /// A `null` argument leaves that part unchanged, a blank description clears it, and a present collection replaces
    /// the current assignments.
    void update(
        AccessScope accessScope,
        UUID groupId,
        ObjectAuthorizationPredicate<GroupInfo> authorization,
        @Nullable String displayName,
        @Nullable String description,
        @Nullable Collection<UUID> childGroupIds,
        @Nullable Collection<UUID> roleIds,
        AccessDelegation delegation
    );

    /// Deletes a Group with its memberships, Role assignments and hierarchy links. Its members, children and Roles stay.
    void delete(
        AccessScope accessScope,
        UUID groupId,
        ObjectAuthorizationPredicate<GroupInfo> authorization,
        AccessDelegation delegation
    );
}
