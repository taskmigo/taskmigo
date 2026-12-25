package io.taskmigo.ticket.persistence;

import io.taskmigo.ticket.discussion.domain.Discussion;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "ticket_discussions")
@SuppressWarnings("NotNullFieldNotInitialized")
class TicketDiscussionEntity {

    @Id
    private UUID id;

    @Column(name = "ticket_id", nullable = false)
    private UUID ticketId;

    @Column(nullable = false, columnDefinition = "text")
    private String title;

    @Column(nullable = false, columnDefinition = "text")
    private String description;

    @Column(name = "created_by", nullable = false)
    private UUID createdBy;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "last_activity_at", nullable = false)
    private Instant lastActivityAt;

    @Column(name = "comment_count", nullable = false)
    private long commentCount;

    protected TicketDiscussionEntity() {}

    TicketDiscussionEntity(Discussion discussion) {
        this.id = discussion.id();
        this.ticketId = discussion.ticketId();
        this.title = discussion.title();
        this.description = discussion.description();
        this.createdBy = discussion.createdBy();
        this.createdAt = discussion.createdAt();
        this.lastActivityAt = discussion.lastActivityAt();
        this.commentCount = discussion.commentCount();
    }

    void updateActivity(Discussion discussion) {
        this.lastActivityAt = discussion.lastActivityAt();
        this.commentCount = discussion.commentCount();
    }

    Discussion toDomain() {
        return new Discussion(
            this.id,
            this.ticketId,
            this.title,
            this.description,
            this.createdBy,
            this.createdAt,
            this.lastActivityAt,
            this.commentCount
        );
    }
}
