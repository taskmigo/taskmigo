package io.taskmigo.authorization.request.application.resolution;

import io.taskmigo.authorization.core.AccessScope;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

/// Resolves the Roles that conditions ask for, always as codes and with every Role that comes with another one.
///
/// It finds only the Roles of one access scope, because another one may use the same codes for something else.
public interface EffectiveRoleResolver {
    /// Returns the Roles that the users have directly or through a Group. An unknown user is an error.
    List<String> ofUsers(AccessScope accessScope, Collection<UUID> userIds);

    /// Returns the Roles that a member of the Groups gets from them. An unknown Group gives none.
    List<String> ofGroups(AccessScope accessScope, Collection<UUID> groupIds);

    /// Returns the Roles themselves and those they bring. An unknown Role gives none.
    List<String> ofRoles(AccessScope accessScope, Collection<UUID> roleIds);
}
