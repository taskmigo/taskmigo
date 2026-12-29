package io.taskmigo.ticket.persistence;

import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

interface JpaTicketTypeRepository extends JpaRepository<TicketTypeEntity, UUID> {
    Optional<TicketTypeEntity> findByIdAndOrganizationId(UUID id, UUID organizationId);

    List<TicketTypeEntity> findAllByOrganizationIdAndIdIn(UUID organizationId, Collection<UUID> ids);

    List<TicketTypeEntity> findAllByOrganizationId(UUID organizationId);

    boolean existsByOrganizationIdAndKey(UUID organizationId, String key);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<TicketTypeEntity> findFirstByIdAndOrganizationId(UUID id, UUID organizationId);

    @Lock(LockModeType.PESSIMISTIC_READ)
    Optional<TicketTypeEntity> findOneByIdAndOrganizationId(UUID id, UUID organizationId);
}
