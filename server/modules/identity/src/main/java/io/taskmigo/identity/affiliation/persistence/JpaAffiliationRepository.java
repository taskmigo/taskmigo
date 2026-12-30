package io.taskmigo.identity.affiliation.persistence;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

interface JpaAffiliationRepository extends JpaRepository<AffiliationEntity, UUID> {
    List<AffiliationEntity> findAllByOrganizationIdAndUserIdIn(UUID organizationId, Collection<UUID> userIds);

    List<AffiliationEntity> findAllByOrganizationIdAndUserId(UUID organizationId, UUID userId);

    List<AffiliationEntity> findAllByUserId(UUID userId);

    Optional<AffiliationEntity> findByIdAndOrganizationIdAndUserId(UUID id, UUID organizationId, UUID userId);
}
