package io.taskmigo.ticket.discussion.application;

import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.ticket.discussion.domain.Comment;
import io.taskmigo.ticket.discussion.domain.Discussion;
import java.util.Optional;
import java.util.UUID;

/// Persists discussions and comments without exposing JPA to the application layer.
public interface TicketDiscussionRepository {
    void insert(Discussion discussion);

    Optional<Discussion> find(UUID ticketId, UUID discussionId);

    /// Finds a discussion and holds it until the transaction ends, so that its comments are added one at a time.
    Optional<Discussion> lock(UUID ticketId, UUID discussionId);

    /// Orders by latest activity, newest first, then by identity.
    OffsetPage<Discussion> list(UUID ticketId, int page, int perPage);

    /// Stores a comment together with the activity it adds to its locked discussion.
    void addComment(Discussion discussion, Comment comment);

    /// Orders by creation time, oldest first, then by identity.
    OffsetPage<Comment> listComments(UUID discussionId, int page, int perPage);
}
