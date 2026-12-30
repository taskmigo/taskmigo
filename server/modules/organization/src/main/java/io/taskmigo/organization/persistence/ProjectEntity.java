package io.taskmigo.organization.persistence;

import io.taskmigo.organization.domain.Project;
import io.taskmigo.organization.domain.ProjectKey;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

@Entity
@Table(name = "projects")
@SuppressWarnings("NotNullFieldNotInitialized")
class ProjectEntity {

    @Id
    UUID id;

    @Column(name = "organization_id", nullable = false)
    UUID organizationId;

    @Column(name = "project_key", nullable = false, length = 100)
    String key;

    @Column(nullable = false)
    String name;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    @Nullable
    @Column(name = "archived_at")
    Instant archivedAt;

    protected ProjectEntity() {}

    ProjectEntity(Project project) {
        this.id = project.id();
        this.organizationId = project.organizationId();
        this.key = project.key().value();
        this.createdAt = project.createdAt();
        this.update(project);
    }

    final void update(Project project) {
        this.name = project.name();
        this.archivedAt = project.archivedAt();
    }

    Project toDomain() {
        return new Project(
            this.id,
            this.organizationId,
            ProjectKey.of(this.key),
            this.name,
            this.createdAt,
            this.archivedAt
        );
    }
}
