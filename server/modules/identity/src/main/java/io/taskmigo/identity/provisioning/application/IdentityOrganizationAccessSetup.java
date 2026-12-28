package io.taskmigo.identity.provisioning.application;

import io.taskmigo.foundation.DomainFailureType;
import io.taskmigo.identity.provisioning.IdentityProvisioningException;
import io.taskmigo.identity.provisioning.application.api.AccessScopeProvisioningService;
import io.taskmigo.organization.application.api.OrganizationAccessSetup;
import io.taskmigo.organization.application.api.OrganizationException;
import java.util.Collection;
import java.util.UUID;

/// Sets up the access of an Organization that somebody creates, who may have named an administrator by mistake.
public class IdentityOrganizationAccessSetup implements OrganizationAccessSetup {

    private final AccessScopeProvisioningService provisioning;

    public IdentityOrganizationAccessSetup(AccessScopeProvisioningService provisioning) {
        this.provisioning = provisioning;
    }

    @Override
    public void setUp(UUID organizationId, Collection<UUID> administratorIds) {
        try {
            this.provisioning.setUp(organizationId, null, administratorIds);
        } catch (IdentityProvisioningException exception) {
            throw new OrganizationException(
                DomainFailureType.INVALID_INPUT,
                "An Organization needs at least one administrator, and every administrator must be an active User",
                exception
            );
        }
    }
}
