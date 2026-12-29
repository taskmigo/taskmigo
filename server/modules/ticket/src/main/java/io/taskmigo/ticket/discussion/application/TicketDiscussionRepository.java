package io.taskmigo.ticket.discussion.application;

import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.ticket.discussion.application.api.CommentAccess;
import io.taskmigo.ticket.discussion.application.api.CommentLocation;
import io.taskmigo.ticket.discussion.application.api.SortDirection;
import io.taskmigo.ticket.discussion.domain.Comment;
import io.taskmigo.ticket.discussion.domain.CommentEvent;
import io.taskmigo.ticket.discussion.domain.CommentRevision;
import io.taskmigo.ticket.discussion.domain.Discussion;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/// Persists discussions and comments without exposing JPA to the application layer.
public interface TicketDiscussionRepository {
    void insert(Discussion discussion);

    Optional<Discussion> find(UUID ticketId, UUID discussionId);

    /// Finds a discussion and holds it until the transaction ends, so that its comments are added one at a time.
    Optional<Discussion> lock(UUID ticketId, UUID discussionId);

    /// Orders by creation time, then by identity.
    OffsetPage<Discussion> list(UUID ticketId, SortDirection direction, int page, int perPage);

    /// Stores a comment together with the activity it adds to its locked discussion.
    void addComment(Discussion discussion, Comment comment);

    /// Orders by creation time, then by identity.
    OffsetPage<Comment> listComments(UUID discussionId, SortDirection direction, int page, int perPage);

    /// Finds where a comment of the Organization belongs.
    Optional<CommentLocation> locateComment(UUID organizationId, UUID commentId);

    Optional<Comment> findComment(UUID commentId);

    Optional<Comment> findComment(UUID discussionId, UUID commentId);

    /// Finds a comment and holds it until the transaction ends, so that changes of it happen one at a time.
    Optional<Comment> lockComment(UUID commentId);

    void updateComment(Comment comment);

    void addRevision(CommentRevision revision);

    /// Orders by revision number.
    List<CommentRevision> revisions(UUID commentId);

    void removeRevisions(UUID commentId);

    void addEvent(CommentEvent event);

    /// Returns deleted, not yet purged comments whose retention ended at or before the given time.
    List<UUID> expiredComments(Instant time, int limit);

    /// Returns those of the comments the predicate matches.
    Set<UUID> matching(List<UUID> commentIds, CommentAccess.Grant grant);
}
