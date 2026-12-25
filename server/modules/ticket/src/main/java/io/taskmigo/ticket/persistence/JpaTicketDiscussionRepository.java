package io.taskmigo.ticket.persistence;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

interface JpaTicketDiscussionRepository extends JpaRepository<TicketDiscussionEntity, UUID> {
    Page<TicketDiscussionEntity> findByTicketId(UUID ticketId, Pageable page);

    Optional<TicketDiscussionEntity> findByIdAndTicketId(UUID id, UUID ticketId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<TicketDiscussionEntity> findFirstByIdAndTicketId(UUID id, UUID ticketId);
}
