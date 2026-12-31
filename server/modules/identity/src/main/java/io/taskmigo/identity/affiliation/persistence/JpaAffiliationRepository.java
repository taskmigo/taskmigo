package io.taskmigo.identity.affiliation.persistence;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

/// A null Project selects the records of the Organization itself, never those of its Projects.
interface JpaAffiliationRepository
    extends JpaRepository<AffiliationEntity, UUID>, JpaSpecificationExecutor<AffiliationEntity>
{
    List<AffiliationEntity> findAllByOrganizationIdAndProjectIdAndUserIdIn(
        UUID organizationId,
        @Nullable UUID projectId,
        Collection<UUID> userIds
    );

    List<AffiliationEntity> findAllByOrganizationIdAndProjectIdAndUserId(
        UUID organizationId,
        @Nullable UUID projectId,
        UUID userId
    );

    List<AffiliationEntity> findAllByUserId(UUID userId);

    Optional<AffiliationEntity> findByIdAndOrganizationIdAndProjectIdAndUserId(
        UUID id,
        UUID organizationId,
        @Nullable UUID projectId,
        UUID userId
    );
}
