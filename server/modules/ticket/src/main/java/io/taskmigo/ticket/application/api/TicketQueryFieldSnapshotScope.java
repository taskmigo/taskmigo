package io.taskmigo.ticket.application.api;

import io.taskmigo.query.QueryFieldContext;
import java.util.function.Supplier;

/// Decides how long one snapshot of the Ticket field registry may be used again, such as during one web request.
///
/// A snapshot must never outlive the work it was taken for: a later request has to see new fields, also those that
/// another server process registered.
@FunctionalInterface
public interface TicketQueryFieldSnapshotScope {
    /// Returns the snapshot of the current scope, taking it when there is none.
    QueryFieldContext snapshot(Supplier<QueryFieldContext> take);
}
