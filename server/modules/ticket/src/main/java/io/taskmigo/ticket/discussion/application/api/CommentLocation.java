package io.taskmigo.ticket.discussion.application.api;

import java.util.UUID;

/// Tells where a comment belongs.
public record CommentLocation(UUID ticketId, UUID discussionId) {}
