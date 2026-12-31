package io.taskmigo.identity.affiliation.application;

import io.taskmigo.identity.affiliation.domain.Representation;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/// Stores representations.
public interface RepresentationRepository {
    List<Representation> of(UUID projectId, Collection<UUID> userIds);

    /// Returns the records of these Users in any of the Projects.
    List<Representation> among(Collection<UUID> projectIds, Collection<UUID> userIds);

    List<Representation> of(UUID projectId, UUID userId);

    /// Returns the representations of a User in every Project.
    List<Representation> ofUser(UUID userId);

    /// Returns the Users with a representation of the Organization in the Project that lasts beyond the given day.
    List<UUID> usersRepresenting(UUID projectId, UUID organizationId, LocalDate after);

    /// Returns the representations of the Organization in the Project that last beyond the given day.
    List<Representation> naming(UUID projectId, UUID organizationId, LocalDate after);

    Optional<Representation> find(UUID projectId, UUID userId, UUID id);

    Representation add(Representation representation);

    /// Saves the days of a representation and returns it with its next version.
    Representation update(Representation representation);

    void delete(UUID id);
}
