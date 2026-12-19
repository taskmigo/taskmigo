package io.taskmigo.ticket.persistence;

import io.taskmigo.eav.query.jpa.EavJpaQueryFieldProvider;
import io.taskmigo.ticket.application.TicketQueryFieldCatalog;
import org.springframework.stereotype.Component;

/// Defines the persistence query surface that authorizes viewing one Ticket's audit history.
@Component
final class TicketHistoryQuerySchema extends TicketQuerySchema {

    TicketHistoryQuerySchema(TicketQueryFieldCatalog runtimeFields, EavJpaQueryFieldProvider eavQueryFields) {
        super(runtimeFields, eavQueryFields, false);
    }

    @Override
    protected String operationId() {
        return "tickets.history";
    }
}
