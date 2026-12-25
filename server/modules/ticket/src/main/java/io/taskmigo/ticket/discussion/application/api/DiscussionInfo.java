package io.taskmigo.ticket.discussion.application.api;

import java.time.Instant;
import java.util.UUID;

/// Exposes one discussion of a Ticket.
public record DiscussionInfo(
    UUID id,
    String title,
    String description,
    UUID createdBy,
    Instant createdAt,
    Instant lastActivityAt,
    long commentCount
) {}
