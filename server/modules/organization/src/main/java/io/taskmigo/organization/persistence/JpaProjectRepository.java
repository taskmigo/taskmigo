package io.taskmigo.organization.persistence;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

interface JpaProjectRepository extends JpaRepository<ProjectEntity, UUID> {
    Optional<ProjectEntity> findByOrganizationIdAndId(UUID organizationId, UUID id);

    Optional<ProjectEntity> findByOrganizationIdAndKey(UUID organizationId, String key);

    List<ProjectEntity> findAllByOrganizationIdOrderByKey(UUID organizationId);

    List<ProjectEntity> findAllByOrderByOrganizationIdAscKeyAsc();

    @Lock(LockModeType.PESSIMISTIC_READ)
    Optional<ProjectEntity> findSharedByOrganizationIdAndId(UUID organizationId, UUID id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<ProjectEntity> findExclusiveByOrganizationIdAndId(UUID organizationId, UUID id);
}
