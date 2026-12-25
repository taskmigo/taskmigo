package io.taskmigo.authorization.request.application.resolution;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

/// Resolves the Roles that Request conditions ask for, always as codes and with every Role that comes with another one.
public interface EffectiveRoleResolver {
    /// Returns the Roles that the users have directly or through a Group. An unknown user is an error.
    List<String> ofUsers(Collection<UUID> userIds);

    /// Returns the Roles that a member of the Groups gets from them. An unknown Group gives none.
    List<String> ofGroups(Collection<UUID> groupIds);

    /// Returns the Roles themselves and those they bring. An unknown Role gives none.
    List<String> ofRoles(Collection<UUID> roleIds);
}
