package io.taskmigo.ticket.persistence;

import io.taskmigo.ticket.discussion.domain.CommentRevision;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "ticket_comment_revisions")
@SuppressWarnings("NotNullFieldNotInitialized")
class TicketCommentRevisionEntity {

    @Id
    private UUID id;

    @Column(name = "comment_id", nullable = false)
    private UUID commentId;

    @Column(name = "revision_number", nullable = false)
    private int revisionNumber;

    @Column(nullable = false, columnDefinition = "text")
    private String body;

    @Column(name = "editor_id", nullable = false)
    private UUID editorId;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected TicketCommentRevisionEntity() {}

    TicketCommentRevisionEntity(CommentRevision revision) {
        this.id = UUID.randomUUID();
        this.commentId = revision.commentId();
        this.revisionNumber = revision.number();
        this.body = revision.body();
        this.editorId = revision.editorId();
        this.createdAt = revision.createdAt();
    }

    CommentRevision toDomain() {
        return new CommentRevision(this.commentId, this.revisionNumber, this.body, this.editorId, this.createdAt);
    }

    UUID getId() {
        return this.id;
    }
}
