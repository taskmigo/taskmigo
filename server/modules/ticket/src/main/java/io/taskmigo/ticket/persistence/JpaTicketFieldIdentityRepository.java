package io.taskmigo.ticket.persistence;

import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

interface JpaTicketFieldIdentityRepository extends JpaRepository<TicketFieldIdentityEntity, UUID> {
    Optional<TicketFieldIdentityEntity> findByOwnerIdAndKey(UUID ownerId, String key);

    Optional<TicketFieldIdentityEntity> findByIdAndOwnerId(UUID id, UUID ownerId);

    List<TicketFieldIdentityEntity> findAllByOwnerId(UUID ownerId);

    List<TicketFieldIdentityEntity> findAllByOwnerIdIn(Collection<UUID> ownerIds);

    List<FieldKey> findDistinctByProjectIdIsNull();

    List<FieldKey> findDistinctByProjectIdIsNotNull();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<TicketFieldIdentityEntity> findFirstByIdAndOwnerId(UUID id, UUID ownerId);

    /// The key of a field, so that a read of keys loads nothing else.
    interface FieldKey {
        String getKey();
    }
}
