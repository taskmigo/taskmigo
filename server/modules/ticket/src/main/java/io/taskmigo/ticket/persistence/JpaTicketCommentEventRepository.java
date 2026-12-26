package io.taskmigo.ticket.persistence;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

interface JpaTicketCommentEventRepository extends JpaRepository<TicketCommentEventEntity, UUID> {}
