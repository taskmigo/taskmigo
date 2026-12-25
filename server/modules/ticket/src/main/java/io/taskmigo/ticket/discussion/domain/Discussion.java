package io.taskmigo.ticket.discussion.domain;

import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

/// Represents one topic that people discuss about a Ticket.
public record Discussion(
    UUID id,
    UUID ticketId,
    String title,
    String description,
    UUID createdBy,
    Instant createdAt,
    Instant lastActivityAt,
    long commentCount
) {
    public Discussion {
        Objects.requireNonNull(id);
        Objects.requireNonNull(ticketId);
        Objects.requireNonNull(title);
        Objects.requireNonNull(description);
        Objects.requireNonNull(createdBy);
        Objects.requireNonNull(createdAt);
        Objects.requireNonNull(lastActivityAt);
    }

    /// Starts a discussion without comments.
    public static Discussion start(
        UUID id,
        UUID ticketId,
        String title,
        String description,
        UUID createdBy,
        Instant now
    ) {
        return new Discussion(id, ticketId, title, description, createdBy, now, now, 0);
    }

    /// Counts a new comment as the latest activity.
    public Discussion commentedAt(Instant time) {
        return new Discussion(
            this.id,
            this.ticketId,
            this.title,
            this.description,
            this.createdBy,
            this.createdAt,
            time,
            this.commentCount + 1
        );
    }
}
