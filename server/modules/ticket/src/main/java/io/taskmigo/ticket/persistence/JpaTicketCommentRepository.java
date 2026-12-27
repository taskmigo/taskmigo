package io.taskmigo.ticket.persistence;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;

interface JpaTicketCommentRepository
    extends JpaRepository<TicketCommentEntity, UUID>, JpaSpecificationExecutor<TicketCommentEntity>
{
    Page<TicketCommentEntity> findByDiscussionId(UUID discussionId, Pageable page);

    Optional<TicketCommentEntity> findByIdAndDiscussionId(UUID id, UUID discussionId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<TicketCommentEntity> findFirstById(UUID id);

    List<TicketCommentEntity> findByDeletedAtNotNullAndPurgedAtIsNullAndExpiresAtLessThanEqualOrderByExpiresAt(
        Instant time,
        Limit limit
    );
}
