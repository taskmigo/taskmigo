package io.taskmigo.ticket.discussion.application.api;

import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.ticket.application.api.TicketInfo;
import java.util.Objects;

/// Tells which Tickets of one owner the caller may view; every operation on a discussion starts from it.
public record TicketVisibility(
    OwnershipContext owner,
    ObjectAuthorizationPredicate<TicketInfo> predicate,
    QueryFieldContext context
) {
    public TicketVisibility {
        Objects.requireNonNull(owner);
        Objects.requireNonNull(predicate);
        Objects.requireNonNull(context);
    }
}
