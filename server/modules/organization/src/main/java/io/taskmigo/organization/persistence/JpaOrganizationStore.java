package io.taskmigo.organization.persistence;

import io.taskmigo.organization.application.OrganizationStore;
import io.taskmigo.organization.domain.Organization;
import io.taskmigo.organization.domain.OrganizationKey;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

/// Adapts Organization aggregate storage to Spring Data JPA.
@Repository
public class JpaOrganizationStore implements OrganizationStore {

    private final JpaOrganizationRepository organizations;

    JpaOrganizationStore(JpaOrganizationRepository organizations) {
        this.organizations = organizations;
    }

    @Override
    public Optional<Organization> find(UUID id) {
        return this.organizations.findById(id).map(OrganizationEntity::toDomain);
    }

    @Override
    public Optional<Organization> findByKey(OrganizationKey key) {
        return this.organizations.findByKey(key.value()).map(OrganizationEntity::toDomain);
    }

    @Override
    public Organization save(Organization organization) {
        return this.organizations.save(new OrganizationEntity(organization)).toDomain();
    }
}
