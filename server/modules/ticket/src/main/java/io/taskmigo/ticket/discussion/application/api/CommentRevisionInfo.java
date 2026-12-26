package io.taskmigo.ticket.discussion.application.api;

import java.time.Instant;
import java.util.UUID;

/// Exposes one revision of a comment; number 1 is the original content.
public record CommentRevisionInfo(int number, String body, UUID editorId, Instant createdAt) {}
