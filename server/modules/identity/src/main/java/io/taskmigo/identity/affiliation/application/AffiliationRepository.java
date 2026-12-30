package io.taskmigo.identity.affiliation.application;

import io.taskmigo.identity.affiliation.domain.Affiliation;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/// Stores memberships and engagements.
public interface AffiliationRepository {
    List<Affiliation> of(UUID organizationId, Collection<UUID> userIds);

    List<Affiliation> of(UUID organizationId, UUID userId);

    /// Returns the records of a User in every Organization.
    List<Affiliation> ofUser(UUID userId);

    Optional<Affiliation> find(UUID organizationId, UUID userId, UUID id);

    Affiliation add(Affiliation affiliation);

    /// Saves the days of a record and returns it with its next version.
    Affiliation update(Affiliation affiliation);

    void delete(UUID id);
}
