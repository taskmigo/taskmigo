package io.taskmigo.organization.provisioning.application.api;

import io.taskmigo.organization.model.DefaultOrganization;
import io.taskmigo.organization.model.OrganizationInfo;
import java.util.UUID;

/// Ensures the deterministic default Organization exists without changing an existing identity.
public interface OrganizationProvisioningService {
    UUID DEFAULT_ORGANIZATION_ID = DefaultOrganization.ID;

    String DEFAULT_ORGANIZATION_KEY = DefaultOrganization.KEY;

    String DEFAULT_ORGANIZATION_NAME = DefaultOrganization.NAME;

    OrganizationInfo ensureDefaultOrganization();
}
