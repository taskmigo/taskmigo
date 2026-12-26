package io.taskmigo.migration.upgrade;

import io.taskmigo.organization.provisioning.application.api.OrganizationProvisioningService;
import org.springframework.stereotype.Component;

/// Adds the default Organization to supported installed databases that predate the ownership foundation.
@Component
final class OrganizationBootstrapUpgradeStep implements UpgradeStep {

    private final OrganizationProvisioningService organizations;

    OrganizationBootstrapUpgradeStep(OrganizationProvisioningService organizations) {
        this.organizations = organizations;
    }

    @Override
    public String id() {
        return "0.1.0-001";
    }

    @Override
    public void execute() {
        this.organizations.ensureDefaultOrganization();
    }
}
