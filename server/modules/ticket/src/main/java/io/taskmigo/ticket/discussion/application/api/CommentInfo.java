package io.taskmigo.ticket.discussion.application.api;

import java.time.Instant;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Exposes one comment of a discussion. A deleted comment carries no content.
public record CommentInfo(
    UUID id,
    @Nullable String body,
    UUID createdBy,
    Instant createdAt,
    long version,
    @Nullable Instant editedAt,
    @Nullable Deletion deletion
) {
    /// The tombstone of a deleted comment.
    ///
    /// @param purged whether the content was removed for good
    /// @param restorable whether the retention has not expired yet
    public record Deletion(Instant deletedAt, UUID deletedBy, Instant expiresAt, boolean purged, boolean restorable) {}
}
