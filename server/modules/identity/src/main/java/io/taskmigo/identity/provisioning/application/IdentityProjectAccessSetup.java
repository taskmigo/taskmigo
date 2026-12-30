package io.taskmigo.identity.provisioning.application;

import io.taskmigo.foundation.DomainFailureType;
import io.taskmigo.identity.provisioning.IdentityProvisioningException;
import io.taskmigo.identity.provisioning.application.api.AccessScopeProvisioningService;
import io.taskmigo.organization.application.api.OrganizationException;
import io.taskmigo.organization.application.api.ProjectAccessSetup;
import java.util.Collection;
import java.util.UUID;

/// Sets up the access of a Project that somebody creates, who may have named an administrator by mistake.
public class IdentityProjectAccessSetup implements ProjectAccessSetup {

    private final AccessScopeProvisioningService provisioning;

    public IdentityProjectAccessSetup(AccessScopeProvisioningService provisioning) {
        this.provisioning = provisioning;
    }

    @Override
    public void setUp(UUID organizationId, UUID projectId, Collection<UUID> administratorIds) {
        try {
            this.provisioning.setUp(organizationId, projectId, administratorIds);
        } catch (IdentityProvisioningException exception) {
            throw new OrganizationException(
                DomainFailureType.INVALID_INPUT,
                "A Project needs at least one administrator, and every administrator must be an active User",
                exception
            );
        }
    }
}
