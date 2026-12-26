package io.taskmigo.ticket.discussion.application.api;

import java.util.Objects;
import java.util.UUID;

/// Names one comment together with the path through which the caller reaches it.
public record CommentTarget(UUID ticketId, UUID discussionId, UUID commentId, TicketVisibility visibility) {
    public CommentTarget {
        Objects.requireNonNull(ticketId);
        Objects.requireNonNull(discussionId);
        Objects.requireNonNull(commentId);
        Objects.requireNonNull(visibility);
    }
}
