package io.taskmigo.organization.model;

import java.time.Instant;
import java.util.UUID;

/// An open invitation of an Organization to a Project.
public record ProjectInvitation(
    UUID id,
    UUID projectId,
    UUID organizationId,
    ProjectRole role,
    UUID invitedByOrganizationId,
    Instant createdAt
) {}
