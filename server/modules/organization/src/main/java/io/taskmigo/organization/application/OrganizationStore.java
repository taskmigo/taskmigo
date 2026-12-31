package io.taskmigo.organization.application;

import io.taskmigo.organization.domain.Organization;
import io.taskmigo.organization.domain.OrganizationHierarchy;
import io.taskmigo.organization.domain.OrganizationKey;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/// Persists Organizations through an application-owned abstraction.
public interface OrganizationStore {
    Optional<Organization> find(UUID id);

    Optional<Organization> findByKey(OrganizationKey key);

    /// Returns the identity of a key without reading the Organization, so that a lock taken next reads it anew.
    Optional<UUID> idOf(OrganizationKey key);

    /// Returns all Organizations ordered by key.
    List<Organization> findAll();

    List<Organization> findAmong(Collection<UUID> ids);

    /// Reads the hierarchy after waiting for every other change of it, which then waits for this transaction.
    OrganizationHierarchy lockHierarchy();

    /// Reads an Organization and keeps it from being archived until this transaction ends.
    Optional<Organization> lockForWork(UUID id);

    /// Stores a new Organization. An existing key is reported as a conflict.
    Organization insert(Organization organization);

    /// Stores the name, place and archive state of an existing Organization.
    void update(Organization organization);
}
