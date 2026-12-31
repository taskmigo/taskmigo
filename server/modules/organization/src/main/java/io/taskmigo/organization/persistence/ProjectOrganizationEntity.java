package io.taskmigo.organization.persistence;

import io.taskmigo.organization.model.ProjectRole;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import java.util.UUID;

@Entity
@Table(name = "project_organizations")
@IdClass(ProjectOrganizationId.class)
@SuppressWarnings("NotNullFieldNotInitialized")
class ProjectOrganizationEntity {

    @Id
    @Column(name = "project_id", nullable = false, updatable = false)
    UUID projectId;

    @Id
    @Column(name = "organization_id", nullable = false, updatable = false)
    UUID organizationId;

    @Enumerated(EnumType.STRING)
    @Column(name = "participation_role", nullable = false, length = 16)
    ProjectRole role;

    @Column(name = "project_key", nullable = false, updatable = false, length = 100)
    String projectKey;

    protected ProjectOrganizationEntity() {}

    ProjectOrganizationEntity(UUID projectId, UUID organizationId, ProjectRole role, String projectKey) {
        this.projectId = projectId;
        this.organizationId = organizationId;
        this.role = role;
        this.projectKey = projectKey;
    }
}
