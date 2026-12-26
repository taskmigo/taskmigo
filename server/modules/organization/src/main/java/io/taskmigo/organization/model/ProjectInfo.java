package io.taskmigo.organization.model;

import java.time.Instant;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Exposes a Project identity, its owning Organization, and its archive state.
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
