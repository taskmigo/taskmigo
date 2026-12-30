package io.taskmigo.ticket.persistence;

import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

interface JpaTicketTypeRepository extends JpaRepository<TicketTypeEntity, UUID> {
    Optional<TicketTypeEntity> findByIdAndOwnerId(UUID id, UUID ownerId);

    List<TicketTypeEntity> findAllByOwnerIdAndIdIn(UUID ownerId, Collection<UUID> ids);

    List<TicketTypeEntity> findAllByOwnerId(UUID ownerId);

    boolean existsByOwnerIdAndKey(UUID ownerId, String key);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<TicketTypeEntity> findFirstByIdAndOwnerId(UUID id, UUID ownerId);

    @Lock(LockModeType.PESSIMISTIC_READ)
    Optional<TicketTypeEntity> findOneByIdAndOwnerId(UUID id, UUID ownerId);
}
