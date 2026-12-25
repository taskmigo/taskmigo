package io.taskmigo.ticket.persistence;

import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

interface JpaTicketCommentRepository extends JpaRepository<TicketCommentEntity, UUID> {
    Page<TicketCommentEntity> findByDiscussionId(UUID discussionId, Pageable page);
}
