package io.taskmigo.organization.domain;

import io.taskmigo.foundation.GraphemeCount;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Represents a Project.
///
/// `organizationId` is the Organization in which it was created. Who owns it is in
/// [io.taskmigo.organization.model.ProjectOrganizations].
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
        if (GraphemeCount.of(name) > Organization.MAX_NAME_LENGTH) {
            throw OrganizationRuleViolation.tooLongName("Project name", Organization.MAX_NAME_LENGTH);
        }
        if (archivedAt != null && archivedAt.isBefore(createdAt)) {
            throw OrganizationRuleViolation.invalidLifecycle();
        }
    }

    /// Creates an active Project of an Organization. The name follows the same rules as that of an Organization.
    public static Project create(
        UUID id,
        UUID organizationId,
        ProjectKey key,
        @Nullable String name,
        Instant createdAt
    ) {
        return new Project(id, organizationId, key, Organization.enteredName(name, "Project name"), createdAt, null);
    }

    /// Returns whether the Project currently accepts mutations.
    public boolean active() {
        return this.archivedAt == null;
    }

    /// Changes the display name. An archived Project is read-only.
    public Project rename(@Nullable String name) {
        if (!this.active()) {
            throw OrganizationRuleViolation.archivedProject();
        }
        return new Project(
            this.id,
            this.organizationId,
            this.key,
            Organization.enteredName(name, "Project name"),
            this.createdAt,
            null
        );
    }

    /// Returns archived state while preserving Project identity and history. Server clocks differ slightly, so the
    /// archive time is never earlier than the creation.
    public Project archive(Instant now) {
        Objects.requireNonNull(now);
        if (this.archivedAt != null) {
            return this;
        }
        Instant archivedAt = now.isBefore(this.createdAt) ? this.createdAt : now;
        return new Project(this.id, this.organizationId, this.key, this.name, this.createdAt, archivedAt);
    }

    /// Restores the Project without changing its identity or creation time.
    public Project restore() {
        return this.archivedAt == null
            ? this
            : new Project(this.id, this.organizationId, this.key, this.name, this.createdAt, null);
    }
}
