package io.taskmigo.organization.persistence;

import io.taskmigo.organization.model.ProjectInvitation;
import io.taskmigo.organization.model.ProjectRole;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "project_invitations")
@SuppressWarnings("NotNullFieldNotInitialized")
class ProjectInvitationEntity {

    @Id
    UUID id;

    @Column(name = "project_id", nullable = false, updatable = false)
    UUID projectId;

    @Column(name = "organization_id", nullable = false, updatable = false)
    UUID organizationId;

    @Enumerated(EnumType.STRING)
    @Column(name = "participation_role", nullable = false, updatable = false, length = 16)
    ProjectRole role;

    @Column(name = "invited_by_organization_id", nullable = false, updatable = false)
    UUID invitedByOrganizationId;

    @Column(name = "created_at", nullable = false, updatable = false)
    Instant createdAt;

    protected ProjectInvitationEntity() {}

    ProjectInvitationEntity(ProjectInvitation invitation) {
        this.id = invitation.id();
        this.projectId = invitation.projectId();
        this.organizationId = invitation.organizationId();
        this.role = invitation.role();
        this.invitedByOrganizationId = invitation.invitedByOrganizationId();
        this.createdAt = invitation.createdAt();
    }

    ProjectInvitation toModel() {
        return new ProjectInvitation(
            this.id,
            this.projectId,
            this.organizationId,
            this.role,
            this.invitedByOrganizationId,
            this.createdAt
        );
    }
}
