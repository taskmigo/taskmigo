package io.taskmigo.organization.domain;

import java.time.Instant;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Represents a Project owned by exactly one Organization.
public record Project(
    UUID id,
    UUID organizationId,
    ProjectKey key,
    String name,
    Instant createdAt,
    @Nullable Instant archivedAt
) {
    public Project {
        Objects.requireNonNull(id);
        Objects.requireNonNull(organizationId);
        Objects.requireNonNull(key);
        Objects.requireNonNull(createdAt);
        name = Organization.requiredName(name, "Project name");
        if (archivedAt != null && archivedAt.isBefore(createdAt)) {
            throw OrganizationRuleViolation.invalidLifecycle();
        }
    }

    /// Returns whether the Project currently accepts mutations.
    public boolean active() {
        return this.archivedAt == null;
    }

    /// Returns archived state while preserving Project identity and history.
    public Project archive(Instant archivedAt) {
        Objects.requireNonNull(archivedAt);
        return this.archivedAt == null
            ? new Project(this.id, this.organizationId, this.key, this.name, this.createdAt, archivedAt)
            : this;
    }

    /// Restores the Project without changing its identity or creation time.
    public Project restore() {
        return this.archivedAt == null
            ? this
            : new Project(this.id, this.organizationId, this.key, this.name, this.createdAt, null);
    }
}
