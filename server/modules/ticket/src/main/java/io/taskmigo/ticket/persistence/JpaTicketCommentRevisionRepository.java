package io.taskmigo.ticket.persistence;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

interface JpaTicketCommentRevisionRepository extends JpaRepository<TicketCommentRevisionEntity, UUID> {
    List<TicketCommentRevisionEntity> findByCommentIdOrderByRevisionNumber(UUID commentId);

    void deleteByCommentId(UUID commentId);
}
