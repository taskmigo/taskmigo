package io.taskmigo.authorization.request.application.resolution;

import io.taskmigo.authorization.core.AccessScope;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

/// Resolves the Roles that conditions ask for, always as codes and with every Role that comes with another one.
///
/// It finds only the Roles of the access scope that owns the condition, because another one may use the same codes for
/// something else. A Group or Role must exist there or in the access scope of the request. Any other id is an error and
/// never an empty answer, because a condition would take that for "does not bring the Role". Something of a third access
/// scope is an error too, so nobody learns from the answer that it exists.
public interface EffectiveRoleResolver {
    /// Returns the Roles that the users have directly or through a Group. An unknown user is an error.
    List<String> ofUsers(AccessScope owner, Collection<UUID> userIds);

    /// Returns the Roles that a member of the Groups gets from them.
    List<String> ofGroups(AccessScope owner, AccessScope requested, Collection<UUID> groupIds);

    /// Returns the Roles themselves and those they bring.
    List<String> ofRoles(AccessScope owner, AccessScope requested, Collection<UUID> roleIds);
}
