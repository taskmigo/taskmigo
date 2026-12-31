package io.taskmigo.organization.model;

import java.time.Instant;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Exposes a Project identity and its archive state.
///
/// `organizationId` is the Organization in which the Project was created. It never changes and says where the work of
/// the Project is stored, not who owns it now.
public record ProjectInfo(
    UUID id,
    UUID organizationId,
    String key,
    String name,
    Instant createdAt,
    @Nullable Instant archivedAt
) {
    /// Returns whether the Project currently accepts mutations.
    public boolean active() {
        return this.archivedAt == null;
    }
}
