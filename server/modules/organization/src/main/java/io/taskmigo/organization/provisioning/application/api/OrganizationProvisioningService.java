package io.taskmigo.organization.provisioning.application.api;

import io.taskmigo.organization.model.OrganizationInfo;
import java.util.UUID;

/// Ensures the deterministic default Organization exists without changing an existing identity.
public interface OrganizationProvisioningService {
    UUID DEFAULT_ORGANIZATION_ID = UUID.fromString("00000000-0000-5000-8000-000000000001");

    String DEFAULT_ORGANIZATION_KEY = "default";

    String DEFAULT_ORGANIZATION_NAME = "Default Organization";

    OrganizationInfo ensureDefaultOrganization();
}
