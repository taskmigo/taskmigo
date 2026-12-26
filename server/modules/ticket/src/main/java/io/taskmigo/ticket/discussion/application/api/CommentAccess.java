package io.taskmigo.ticket.discussion.application.api;

import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.query.QueryFieldContext;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Tells whose comments the caller may change with one action. The author may always; anyone else needs a matching
/// Object Statement.
///
/// @param actorId the caller
/// @param others the Comments of other people the action reaches, or null when it reaches none
public record CommentAccess(UUID actorId, @Nullable Grant others) {
    public record Grant(ObjectAuthorizationPredicate<CommentInfo> predicate, QueryFieldContext context) {
        public Grant {
            Objects.requireNonNull(predicate);
            Objects.requireNonNull(context);
        }
    }

    public CommentAccess {
        Objects.requireNonNull(actorId);
    }
}
