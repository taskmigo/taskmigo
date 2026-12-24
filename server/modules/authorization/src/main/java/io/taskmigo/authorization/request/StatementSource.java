package io.taskmigo.authorization.request;

import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// One path by which a Statement reaches a user.
///
/// @param role the Role that holds the Statement, or null when the user or Group holds it directly
/// @param inheritedBy the granted Role that inherits {@code role}, or null when {@code role} is granted itself
/// @param groups the Group the user belongs to and the inherited Group that holds the grant, empty for a direct grant
public record StatementSource(@Nullable Grant role, @Nullable Grant inheritedBy, List<Grant> groups) {
    public StatementSource {
        groups = List.copyOf(groups);
    }

    /// A Role or Group with its display name.
    public record Grant(UUID id, String name) {}
}
