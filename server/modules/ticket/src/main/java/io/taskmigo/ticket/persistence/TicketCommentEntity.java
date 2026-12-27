package io.taskmigo.ticket.persistence;

import io.taskmigo.ticket.discussion.domain.Comment;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

@Entity
@Table(name = "ticket_comments")
@SuppressWarnings("NotNullFieldNotInitialized")
class TicketCommentEntity {

    @Id
    UUID id;

    @Column(name = "discussion_id", nullable = false)
    UUID discussionId;

    @Column(columnDefinition = "text")
    @Nullable
    String body;

    @Column(name = "created_by", nullable = false)
    UUID createdBy;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    @Column(nullable = false)
    long version;

    @Column(name = "edited_at")
    @Nullable
    Instant editedAt;

    @Column(name = "deleted_at")
    @Nullable
    Instant deletedAt;

    @Column(name = "deleted_by")
    @Nullable
    UUID deletedBy;

    @Column(name = "retention_days")
    @Nullable
    Integer retentionDays;

    @Column(name = "expires_at")
    @Nullable
    Instant expiresAt;

    @Column(name = "purged_at")
    @Nullable
    Instant purgedAt;

    protected TicketCommentEntity() {}

    TicketCommentEntity(Comment comment) {
        this.id = comment.id();
        this.discussionId = comment.discussionId();
        this.createdBy = comment.createdBy();
        this.createdAt = comment.createdAt();
        this.update(comment);
    }

    void update(Comment comment) {
        this.body = comment.body();
        this.version = comment.version();
        this.editedAt = comment.editedAt();
        Comment.Deletion deletion = comment.deletion();
        this.deletedAt = deletion == null ? null : deletion.deletedAt();
        this.deletedBy = deletion == null ? null : deletion.deletedBy();
        this.retentionDays = deletion == null ? null : deletion.retentionDays();
        this.expiresAt = deletion == null ? null : deletion.expiresAt();
        this.purgedAt = deletion == null ? null : deletion.purgedAt();
    }

    Comment toDomain() {
        Comment.Deletion deletion =
            this.deletedAt == null || this.deletedBy == null || this.retentionDays == null || this.expiresAt == null
                ? null
                : new Comment.Deletion(
                      this.deletedAt,
                      this.deletedBy,
                      this.retentionDays,
                      this.expiresAt,
                      this.purgedAt
                  );
        return new Comment(
            this.id,
            this.discussionId,
            this.body,
            this.createdBy,
            this.createdAt,
            this.version,
            this.editedAt,
            deletion
        );
    }
}
