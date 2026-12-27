package io.taskmigo.ticket.discussion.domain;

import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

/// Represents the content of a comment after one change; number 1 is the original content.
public record CommentRevision(UUID commentId, int number, String body, UUID editorId, Instant createdAt) {
    public CommentRevision {
        Objects.requireNonNull(commentId);
        Objects.requireNonNull(body);
        Objects.requireNonNull(editorId);
        Objects.requireNonNull(createdAt);
    }
}
