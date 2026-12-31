package io.taskmigo.identity.affiliation.persistence;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

interface JpaRepresentationRepository extends JpaRepository<RepresentationEntity, UUID> {
    List<RepresentationEntity> findAllByProjectIdAndUserIdIn(UUID projectId, Collection<UUID> userIds);

    List<RepresentationEntity> findAllByProjectIdInAndUserIdIn(Collection<UUID> projectIds, Collection<UUID> userIds);

    List<RepresentationEntity> findAllByProjectIdAndUserId(UUID projectId, UUID userId);

    List<RepresentationEntity> findAllByUserId(UUID userId);

    List<RepresentedUser> findUsersByProjectIdAndOrganizationIdAndEndDateIsNull(UUID projectId, UUID organizationId);

    List<RepresentedUser> findUsersByProjectIdAndOrganizationIdAndEndDateAfter(
        UUID projectId,
        UUID organizationId,
        LocalDate after
    );

    List<RepresentationEntity> findAllByProjectIdAndOrganizationIdAndEndDateIsNull(UUID projectId, UUID organizationId);

    List<RepresentationEntity> findAllByProjectIdAndOrganizationIdAndEndDateAfter(
        UUID projectId,
        UUID organizationId,
        LocalDate after
    );

    Optional<RepresentationEntity> findByIdAndProjectIdAndUserId(UUID id, UUID projectId, UUID userId);

    /// Reads only whose a representation is, so that no record is loaded before its User is locked.
    interface RepresentedUser {
        UUID getUserId();
    }
}
