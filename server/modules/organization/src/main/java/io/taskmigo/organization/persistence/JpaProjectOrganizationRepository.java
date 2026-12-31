package io.taskmigo.organization.persistence;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

interface JpaProjectOrganizationRepository extends JpaRepository<ProjectOrganizationEntity, ProjectOrganizationId> {
    Optional<ProjectOrganizationEntity> findByOrganizationIdAndProjectKey(UUID organizationId, String projectKey);

    List<ProjectOrganizationEntity> findAllByOrganizationIdOrderByProjectKey(UUID organizationId);

    List<ProjectOrganizationEntity> findAllByProjectIdIn(Collection<UUID> projectIds);
}
