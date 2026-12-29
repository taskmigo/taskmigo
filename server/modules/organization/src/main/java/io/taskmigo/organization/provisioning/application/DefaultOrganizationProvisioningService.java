package io.taskmigo.organization.provisioning.application;

import io.taskmigo.organization.application.OrganizationStore;
import io.taskmigo.organization.domain.Organization;
import io.taskmigo.organization.domain.OrganizationKey;
import io.taskmigo.organization.model.OrganizationInfo;
import io.taskmigo.organization.provisioning.application.api.OrganizationProvisioningService;
import java.time.Instant;
import org.springframework.transaction.annotation.Transactional;

/// Idempotently establishes the deterministic default Organization.
@Transactional
public class DefaultOrganizationProvisioningService implements OrganizationProvisioningService {

    private final OrganizationStore organizations;

    public DefaultOrganizationProvisioningService(OrganizationStore organizations) {
        this.organizations = organizations;
    }

    @Override
    public OrganizationInfo ensureDefaultOrganization() {
        OrganizationKey key = OrganizationKey.of(DEFAULT_ORGANIZATION_KEY);
        Organization organization = this.organizations
            .findByKey(key)
            .orElseGet(() ->
                this.organizations.insert(
                    Organization.create(DEFAULT_ORGANIZATION_ID, key, DEFAULT_ORGANIZATION_NAME, null, Instant.now())
                )
            );
        if (!organization.id().equals(DEFAULT_ORGANIZATION_ID)) {
            throw new IllegalStateException("The default Organization key belongs to another identity");
        }
        return new OrganizationInfo(
            organization.id(),
            organization.key().value(),
            organization.name(),
            organization.parentId(),
            organization.createdAt(),
            organization.archivedAt()
        );
    }
}
