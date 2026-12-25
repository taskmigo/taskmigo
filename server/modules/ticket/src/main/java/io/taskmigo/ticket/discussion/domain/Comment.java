package io.taskmigo.ticket.discussion.domain;

import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

/// Represents one comment in a discussion.
public record Comment(UUID id, UUID discussionId, String body, UUID createdBy, Instant createdAt) {
    public Comment {
        Objects.requireNonNull(id);
        Objects.requireNonNull(discussionId);
        Objects.requireNonNull(body);
        Objects.requireNonNull(createdBy);
        Objects.requireNonNull(createdAt);
    }
}
