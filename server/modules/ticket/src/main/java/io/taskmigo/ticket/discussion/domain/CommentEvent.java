package io.taskmigo.ticket.discussion.domain;

import java.time.Instant;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Records one deletion, restoration or purge of a comment, without any content.
///
/// @param actorId null for a purge, which no User performs
/// @param deletion the deletion that the event is about
public record CommentEvent(
    UUID commentId,
    Kind kind,
    @Nullable UUID actorId,
    Instant occurredAt,
    Comment.Deletion deletion
) {
    public enum Kind {
        DELETED,
        RESTORED,
        PURGED,
    }

    public CommentEvent {
        Objects.requireNonNull(commentId);
        Objects.requireNonNull(kind);
        Objects.requireNonNull(occurredAt);
        Objects.requireNonNull(deletion);
    }
}
