package io.taskmigo.ticket.persistence;

import io.taskmigo.ticket.discussion.domain.Comment;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "ticket_comments")
@SuppressWarnings("NotNullFieldNotInitialized")
class TicketCommentEntity {

    @Id
    private UUID id;

    @Column(name = "discussion_id", nullable = false)
    private UUID discussionId;

    @Column(nullable = false, columnDefinition = "text")
    private String body;

    @Column(name = "created_by", nullable = false)
    private UUID createdBy;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected TicketCommentEntity() {}

    TicketCommentEntity(Comment comment) {
        this.id = comment.id();
        this.discussionId = comment.discussionId();
        this.body = comment.body();
        this.createdBy = comment.createdBy();
        this.createdAt = comment.createdAt();
    }

    Comment toDomain() {
        return new Comment(this.id, this.discussionId, this.body, this.createdBy, this.createdAt);
    }
}
