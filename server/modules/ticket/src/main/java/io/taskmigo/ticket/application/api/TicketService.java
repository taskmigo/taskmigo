package io.taskmigo.ticket.application.api;

import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.query.ListQuerySpec;
import io.taskmigo.query.QueryFieldContext;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Defines Ticket creation, query, and historical-schema-preserving mutation use cases of one owner.
///
/// A Ticket or Type of another owner is reported as unknown. Changes fail with a conflict while the owner is archived.
public interface TicketService {
    UUID create(
        OwnershipContext owner,
        UUID ticketTypeId,
        String title,
        String status,
        Map<String, ?> customFields,
        UUID actorId,
        @Nullable UUID expectedTemplateVersionId
    );

    OffsetPage<TicketInfo> list(
        OwnershipContext owner,
        int page,
        int perPage,
        @Nullable UUID ticketTypeId,
        ListQuerySpec<TicketInfo> query,
        ObjectAuthorizationPredicate<TicketInfo> authorization
    );

    TicketInfo read(
        OwnershipContext owner,
        UUID ticketId,
        ObjectAuthorizationPredicate<TicketInfo> authorization,
        QueryFieldContext context
    );

    /// Verifies that the caller may view one Ticket's history, without revealing why access was denied.
    ///
    /// @throws IllegalArgumentException when the Ticket is unknown or the history decision denies it
    void requireHistoryAccess(
        OwnershipContext owner,
        UUID ticketId,
        ObjectAuthorizationPredicate<TicketInfo> historyAuthorization,
        QueryFieldContext context
    );

    TicketInfo update(
        OwnershipContext owner,
        UUID ticketId,
        TicketPatch patch,
        ObjectAuthorizationPredicate<TicketInfo> authorization,
        QueryFieldContext context
    );
}
