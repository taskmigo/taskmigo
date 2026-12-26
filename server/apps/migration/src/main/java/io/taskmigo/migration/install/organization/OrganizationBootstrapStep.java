package io.taskmigo.migration.install.organization;

import io.taskmigo.migration.install.InstallStep;
import io.taskmigo.organization.provisioning.application.api.OrganizationProvisioningService;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

/// Establishes the default Organization before ordinary first-install data.
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
final class OrganizationBootstrapStep implements InstallStep {

    private final OrganizationProvisioningService organizations;

    OrganizationBootstrapStep(OrganizationProvisioningService organizations) {
        this.organizations = organizations;
    }

    @Override
    public void execute() {
        this.organizations.ensureDefaultOrganization();
    }
}
