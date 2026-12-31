package io.taskmigo.organization.persistence;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

interface JpaOrganizationRepository extends JpaRepository<OrganizationEntity, UUID> {
    Optional<OrganizationEntity> findByKey(String key);

    List<OrganizationEntity> findAllByOrderByKey();

    /// Reads the identity alone, so that no Organization is kept in memory before it is locked.
    Optional<Identity> findIdentityByKey(String key);

    interface Identity {
        UUID getId();
    }

    @Lock(LockModeType.PESSIMISTIC_READ)
    Optional<OrganizationEntity> findFirstById(UUID id);
}
