package io.taskmigo.ticket.discussion.application.api;

import io.taskmigo.foundation.OffsetPage;
import java.util.UUID;

/// Defines how people discuss a Ticket.
///
/// Every operation fails with `NOT_FOUND` when the Ticket is unknown or not visible to the caller, or when the
/// discussion does not belong to it, without telling these cases apart. Texts are limited in user-perceived characters.
public interface TicketDiscussionService {
    /// Longest title of a discussion.
    int MAX_TITLE_LENGTH = 200;

    /// Longest description of a discussion and longest comment.
    int MAX_TEXT_LENGTH = 10_000;

    /// Lists the discussions of a Ticket, the one with the latest activity first.
    OffsetPage<DiscussionInfo> list(UUID ticketId, TicketVisibility visibility, int page, int perPage);

    DiscussionInfo read(UUID ticketId, UUID discussionId, TicketVisibility visibility);

    /// Starts a discussion and returns its identity. The Ticket itself does not change.
    UUID create(UUID ticketId, String title, String description, UUID actorId, TicketVisibility visibility);

    /// Lists the comments of a discussion, the oldest first.
    OffsetPage<CommentInfo> listComments(
        UUID ticketId,
        UUID discussionId,
        TicketVisibility visibility,
        int page,
        int perPage
    );

    /// Adds a comment, which becomes the latest activity of its discussion, and returns its identity.
    UUID addComment(UUID ticketId, UUID discussionId, String body, UUID actorId, TicketVisibility visibility);
}
