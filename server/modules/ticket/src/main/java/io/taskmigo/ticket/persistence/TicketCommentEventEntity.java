package io.taskmigo.ticket.persistence;

import io.taskmigo.ticket.discussion.domain.Comment;
import io.taskmigo.ticket.discussion.domain.CommentEvent;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

@Entity
@Table(name = "ticket_comment_events")
@SuppressWarnings("NotNullFieldNotInitialized")
class TicketCommentEventEntity {

    @Id
    private UUID id;

    @Column(name = "comment_id", nullable = false)
    private UUID commentId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private CommentEvent.Kind kind;

    @Column(name = "actor_id")
    @Nullable
    private UUID actorId;

    @Column(name = "occurred_at", nullable = false)
    private Instant occurredAt;

    @Column(name = "retention_days")
    @Nullable
    private Integer retentionDays;

    @Column(name = "expires_at")
    @Nullable
    private Instant expiresAt;

    protected TicketCommentEventEntity() {}

    TicketCommentEventEntity(CommentEvent event) {
        this.id = UUID.randomUUID();
        this.commentId = event.commentId();
        this.kind = event.kind();
        this.actorId = event.actorId();
        this.occurredAt = event.occurredAt();
        Comment.Deletion deletion = event.deletion();
        this.retentionDays = deletion.retentionDays();
        this.expiresAt = deletion.expiresAt();
    }

    UUID getId() {
        return this.id;
    }

    UUID getCommentId() {
        return this.commentId;
    }

    CommentEvent.Kind getKind() {
        return this.kind;
    }

    @Nullable
    UUID getActorId() {
        return this.actorId;
    }

    Instant getOccurredAt() {
        return this.occurredAt;
    }

    @Nullable
    Integer getRetentionDays() {
        return this.retentionDays;
    }

    @Nullable
    Instant getExpiresAt() {
        return this.expiresAt;
    }
}
