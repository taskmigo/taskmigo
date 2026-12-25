package io.taskmigo.ticket.discussion.application.api;

import java.time.Instant;
import java.util.UUID;

/// Exposes one comment of a discussion.
public record CommentInfo(UUID id, String body, UUID createdBy, Instant createdAt) {}
