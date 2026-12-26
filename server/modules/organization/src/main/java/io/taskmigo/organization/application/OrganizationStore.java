package io.taskmigo.organization.application;

import io.taskmigo.organization.domain.Organization;
import io.taskmigo.organization.domain.OrganizationKey;
import java.util.Optional;
import java.util.UUID;

/// Persists Organization roots through an application-owned abstraction.
public interface OrganizationStore {
    Optional<Organization> find(UUID id);

    Optional<Organization> findByKey(OrganizationKey key);

    Organization save(Organization organization);
}
