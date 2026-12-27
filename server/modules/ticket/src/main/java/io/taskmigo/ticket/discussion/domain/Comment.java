package io.taskmigo.ticket.discussion.domain;

import java.time.Duration;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Represents one comment in a discussion.
///
/// @param body the latest content; null once the content of a deleted comment was purged
/// @param version grows with every change, so that a change based on an older state is refused
/// @param editedAt when the content last changed
/// @param deletion set while the comment is deleted
public record Comment(
    UUID id,
    UUID discussionId,
    @Nullable String body,
    UUID createdBy,
    Instant createdAt,
    long version,
    @Nullable Instant editedAt,
    @Nullable Deletion deletion
) {
    /// The deletion of a comment with the retention that applied when it happened.
    ///
    /// @param expiresAt from this moment on the content cannot be restored
    /// @param purgedAt when the content was removed
    public record Deletion(
        Instant deletedAt,
        UUID deletedBy,
        int retentionDays,
        Instant expiresAt,
        @Nullable Instant purgedAt
    ) {
        public Deletion {
            Objects.requireNonNull(deletedAt);
            Objects.requireNonNull(deletedBy);
            Objects.requireNonNull(expiresAt);
        }

        public boolean restorableAt(Instant time) {
            return this.purgedAt == null && time.isBefore(this.expiresAt);
        }
    }

    public Comment {
        Objects.requireNonNull(id);
        Objects.requireNonNull(discussionId);
        Objects.requireNonNull(createdBy);
        Objects.requireNonNull(createdAt);
    }

    /// Creates a comment that was neither edited nor deleted.
    public Comment(UUID id, UUID discussionId, String body, UUID createdBy, Instant createdAt) {
        this(id, discussionId, body, createdBy, createdAt, 0, null, null);
    }

    public Comment edited(String text, Instant time) {
        return new Comment(
            this.id,
            this.discussionId,
            text,
            this.createdBy,
            this.createdAt,
            this.version + 1,
            time,
            null
        );
    }

    /// Deletes the comment. The deadline is fixed now; a later change of the setting does not move it.
    public Comment deleted(UUID actorId, Instant time, int retentionDays) {
        Instant expiresAt = time.plus(Duration.ofDays(retentionDays));
        return this.with(this.body, new Deletion(time, actorId, retentionDays, expiresAt, null));
    }

    public Comment restored() {
        return this.with(this.body, null);
    }

    /// Removes the content and keeps the tombstone.
    public Comment purged(Instant time) {
        Deletion current = Objects.requireNonNull(this.deletion);
        return this.with(
            null,
            new Deletion(current.deletedAt(), current.deletedBy(), current.retentionDays(), current.expiresAt(), time)
        );
    }

    private Comment with(@Nullable String text, @Nullable Deletion next) {
        return new Comment(
            this.id,
            this.discussionId,
            text,
            this.createdBy,
            this.createdAt,
            this.version + 1,
            this.editedAt,
            next
        );
    }
}
