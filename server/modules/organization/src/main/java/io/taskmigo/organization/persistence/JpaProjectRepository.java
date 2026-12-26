package io.taskmigo.organization.persistence;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

interface JpaProjectRepository extends JpaRepository<ProjectEntity, UUID> {
    Optional<ProjectEntity> findByOrganizationIdAndId(UUID organizationId, UUID id);

    Optional<ProjectEntity> findByOrganizationIdAndKey(UUID organizationId, String key);

    List<ProjectEntity> findAllByOrganizationIdOrderByKey(UUID organizationId);
}
