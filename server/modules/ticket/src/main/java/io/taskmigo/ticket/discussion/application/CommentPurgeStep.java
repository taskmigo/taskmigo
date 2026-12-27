package io.taskmigo.ticket.discussion.application;

import io.taskmigo.audit.application.privacy.AuditPrivacyService;
import io.taskmigo.ticket.discussion.domain.Comment;
import io.taskmigo.ticket.discussion.domain.CommentEvent;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/// Purges one comment in its own transaction, so that a failure keeps the others purged and a lock is held shortly.
public class CommentPurgeStep {

    private final TicketDiscussionRepository discussions;
    private final @Nullable AuditPrivacyService audits;
    private final Clock clock;

    public CommentPurgeStep(TicketDiscussionRepository discussions, @Nullable AuditPrivacyService audits, Clock clock) {
        this.discussions = Objects.requireNonNull(discussions);
        this.audits = audits;
        this.clock = Objects.requireNonNull(clock);
    }

    /// Checks again under the lock: a restoration may have happened since the comment was selected.
    ///
    /// @return whether this call purged the comment
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public boolean purge(UUID commentId) {
        Comment comment = this.discussions.lockComment(commentId).orElse(null);
        Instant now = this.clock.instant().truncatedTo(ChronoUnit.MILLIS);
        Comment.Deletion deletion = comment == null ? null : comment.deletion();
        if (comment == null || deletion == null || deletion.purgedAt() != null || now.isBefore(deletion.expiresAt())) {
            return false;
        }
        this.discussions.removeRevisions(commentId);
        this.discussions.updateComment(comment.purged(now));
        this.discussions.addEvent(new CommentEvent(commentId, CommentEvent.Kind.PURGED, null, now, deletion));
        if (this.audits != null) {
            this.audits.scrubFields(
                TicketDiscussionServiceImpl.COMMENT_ENTITY_TYPE,
                commentId.toString(),
                Set.of("body")
            );
        }
        return true;
    }
}
