package io.taskmigo.ticket.application.api;

import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.query.ListQuerySpec;
import io.taskmigo.query.QueryFieldContext;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Defines Ticket creation, query, and historical-schema-preserving mutation use cases.
public interface TicketService {
    UUID create(
        UUID ticketTypeId,
        String title,
        String status,
        Map<String, ?> customFields,
        UUID actorId,
        @Nullable UUID expectedTemplateVersionId
    );

    OffsetPage<TicketInfo> list(
        int page,
        int perPage,
        @Nullable UUID ticketTypeId,
        ListQuerySpec<TicketInfo> query,
        ObjectAuthorizationPredicate<TicketInfo> authorization
    );

    TicketInfo read(UUID ticketId, ObjectAuthorizationPredicate<TicketInfo> authorization, QueryFieldContext context);

    /// Verifies that the caller may view one Ticket's history, without revealing why access was denied.
    ///
    /// Both the Ticket read decision and the history decision must permit the Ticket.
    ///
    /// @throws IllegalArgumentException when the Ticket is unknown or either decision denies it
    void requireHistoryAccess(
        UUID ticketId,
        ObjectAuthorizationPredicate<TicketInfo> readAuthorization,
        ObjectAuthorizationPredicate<TicketInfo> historyAuthorization,
        QueryFieldContext context
    );

    TicketInfo update(
        UUID ticketId,
        TicketPatch patch,
        ObjectAuthorizationPredicate<TicketInfo> authorization,
        QueryFieldContext context
    );
}
