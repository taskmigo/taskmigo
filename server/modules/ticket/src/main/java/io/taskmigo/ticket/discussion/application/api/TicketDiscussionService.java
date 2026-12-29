package io.taskmigo.ticket.discussion.application.api;

import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.organization.model.OwnershipContext;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/// Defines how people discuss a Ticket.
///
/// Every operation fails with `NOT_FOUND` when the Ticket is unknown or not visible to the caller, or when the
/// discussion does not belong to it, without telling these cases apart. Adding text
/// fails with `CONFLICT` while the owner of the Ticket is archived. Texts are limited in user-perceived characters.
public interface TicketDiscussionService {
    /// Longest title of a discussion.
    int MAX_TITLE_LENGTH = 200;

    /// Longest description of a discussion and longest comment.
    int MAX_TEXT_LENGTH = 10_000;

    /// Lists the discussions of a Ticket by the time they were started.
    OffsetPage<DiscussionInfo> list(
        UUID ticketId,
        TicketVisibility visibility,
        SortDirection direction,
        int page,
        int perPage
    );

    DiscussionInfo read(UUID ticketId, UUID discussionId, TicketVisibility visibility);

    /// Starts a discussion and returns its identity. The Ticket itself does not change.
    UUID create(UUID ticketId, String title, String description, UUID actorId, TicketVisibility visibility);

    /// Lists the comments of a discussion by the time they were written, deleted ones in their place.
    OffsetPage<CommentInfo> listComments(
        UUID ticketId,
        UUID discussionId,
        TicketVisibility visibility,
        SortDirection direction,
        int page,
        int perPage
    );

    /// Adds a comment, which becomes the latest activity of its discussion, and returns its identity.
    UUID addComment(UUID ticketId, UUID discussionId, String body, UUID actorId, TicketVisibility visibility);

    /// Finds where a comment of the owner belongs, without checking who asks; every change checks that itself.
    CommentLocation locate(OwnershipContext owner, UUID commentId);

    /// Tells which of these comments the access reaches.
    Set<UUID> reachable(List<UUID> commentIds, CommentAccess access);

    /// Replaces the content of a comment. A text that equals the current one changes nothing.
    ///
    /// @param version the version the caller read; an older one fails with `CONFLICT`
    void editComment(CommentTarget target, String body, long version, CommentAccess access);

    /// Deletes a comment. Its content can be restored for the given number of days.
    void deleteComment(CommentTarget target, int retentionDays, CommentAccess access);

    /// Restores a deleted comment whose retention has not expired.
    void restoreComment(CommentTarget target, CommentAccess access);

    /// Lists the revisions of an edited comment, the original first. Fails with `NOT_FOUND` while it is deleted.
    List<CommentRevisionInfo> listRevisions(CommentTarget target);
}
