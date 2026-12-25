package io.taskmigo.authorization.role.application;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/// Resolves Statement ids from directly assigned Roles and their reachable child Roles using bounded reads.
public interface RoleEffectiveStatementRepository {
    Set<UUID> statementIdsForRoles(Collection<UUID> roleIds);

    /// Returns the codes of the given Roles and of every Role they inherit. An unknown Role is left out.
    Set<String> codesForRoles(Collection<UUID> roleIds);

    /// Returns, for each granted Role, that Role and every Role it inherits, with the direct Statements of each.
    Map<UUID, List<ReachableRole>> reachableRoles(Collection<UUID> grantedRoleIds);

    /// One Role reached from a granted Role.
    record ReachableRole(UUID grantedId, String grantedName, UUID id, String name, Set<UUID> statementIds) {
        public ReachableRole {
            statementIds = Set.copyOf(statementIds);
        }

        /// Returns whether the granted Role inherits this Role instead of being this Role.
        public boolean inherited() {
            return !this.grantedId.equals(this.id);
        }
    }
}
