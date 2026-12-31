package io.taskmigo.organization.persistence;

import java.io.Serializable;
import java.util.UUID;

record ProjectOrganizationId(UUID projectId, UUID organizationId) implements Serializable {}
