package io.taskmigo.organization.model;

import java.time.Instant;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Exposes the stable identity, display name, place and archive state of an Organization.
///
/// @param parentId the Organization directly above, or null for a root
/// @param archivedAt when the Organization became read-only, or null while it is active
public record OrganizationInfo(
    UUID id,
    String key,
    String name,
    @Nullable UUID parentId,
    Instant createdAt,
    @Nullable Instant archivedAt
) {
    /// Returns whether the Organization and its work accept changes.
    public boolean active() {
        return this.archivedAt == null;
    }
}
