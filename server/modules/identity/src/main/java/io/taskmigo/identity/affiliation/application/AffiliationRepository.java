package io.taskmigo.identity.affiliation.application;

import io.taskmigo.identity.affiliation.domain.Affiliation;
import io.taskmigo.organization.model.OwnershipContext;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/// Stores memberships and engagements. An owner without a Project selects the records of the Organization itself.
public interface AffiliationRepository {
    /// Returns today's records of these Users of the Organizations themselves and of the Projects.
    List<Affiliation> current(
        Collection<UUID> organizationIds,
        Collection<UUID> projectIds,
        Collection<UUID> userIds,
        LocalDate today
    );

    /// Returns the records of these Users of the owner.
    List<Affiliation> of(OwnershipContext owner, Collection<UUID> userIds);

    List<Affiliation> of(OwnershipContext owner, UUID userId);

    /// Returns the records of a User in every Organization and Project.
    List<Affiliation> ofUser(UUID userId);

    Optional<Affiliation> find(OwnershipContext owner, UUID userId, UUID id);

    Affiliation add(Affiliation affiliation);

    /// Saves the days of a record and returns it with its next version.
    Affiliation update(Affiliation affiliation);

    void delete(UUID id);
}
