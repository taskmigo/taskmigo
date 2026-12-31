package io.taskmigo.identity.affiliation;

import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// One current relationship of a person, with where it comes from.
///
/// @param organizationId the source that records a membership or engagement, or null for a membership of a Project
/// @param projectId the Project of a membership of a Project, or null otherwise
/// @param through the sources through which the relationship is seen: the recording Organization, or those that take
///     part in the Project
/// @param represented the sources that a member represents in the Project today
public record DirectoryRelationship(
    RelationshipType type,
    @Nullable UUID organizationId,
    @Nullable UUID projectId,
    List<UUID> through,
    List<UUID> represented
) {
    public DirectoryRelationship {
        through = List.copyOf(through);
        represented = List.copyOf(represented);
    }
}
