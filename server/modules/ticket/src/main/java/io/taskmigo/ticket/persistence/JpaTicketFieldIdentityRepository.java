package io.taskmigo.ticket.persistence;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

interface JpaTicketFieldIdentityRepository extends JpaRepository<TicketFieldIdentityEntity, UUID> {
    Optional<TicketFieldIdentityEntity> findByOrganizationIdAndKey(UUID organizationId, String key);

    Optional<TicketFieldIdentityEntity> findByIdAndOrganizationId(UUID id, UUID organizationId);

    List<TicketFieldIdentityEntity> findAllByOrganizationId(UUID organizationId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<TicketFieldIdentityEntity> findFirstByIdAndOrganizationId(UUID id, UUID organizationId);
}
