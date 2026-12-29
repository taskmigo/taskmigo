package io.taskmigo.ticket.application;

import io.taskmigo.authorization.object.ObjectAttributeSource;
import io.taskmigo.eav.value.application.EavInstanceService;
import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.query.QuerySchemaView;
import io.taskmigo.ticket.discussion.application.CommentAttributeSource;
import io.taskmigo.ticket.domain.Ticket;
import java.util.HashMap;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/// Reads the attributes of a Ticket, including its custom Fields, that Object Statements can compare.
public class TicketAttributeSource implements ObjectAttributeSource {

    private final TicketRepository tickets;
    private final EavInstanceService instances;
    private final TicketQueryFieldCatalog fields;

    public TicketAttributeSource(
        TicketRepository tickets,
        EavInstanceService instances,
        TicketQueryFieldCatalog fields
    ) {
        this.tickets = Objects.requireNonNull(tickets);
        this.instances = Objects.requireNonNull(instances);
        this.fields = Objects.requireNonNull(fields);
    }

    @Override
    public boolean owns(QuerySchemaView schema) {
        // Comment operations share the prefix, and their object is a comment.
        return (
            schema.operation().startsWith("tickets.") &&
            !schema.operation().startsWith(CommentAttributeSource.OPERATIONS)
        );
    }

    @Transactional(readOnly = true, propagation = Propagation.REQUIRES_NEW)
    @Override
    public Optional<Map<String, Object>> read(UUID id, QueryFieldContext context) {
        return this.fields
            .organizationId(context)
            .flatMap(organizationId -> this.tickets.findById(organizationId, id))
            .map(this::attributes);
    }

    private Map<String, Object> attributes(Ticket ticket) {
        Map<String, Object> attributes = new HashMap<>(this.instances.get(ticket.schemaInstanceId()).values());
        attributes.putAll(
            Map.of(
                "id",
                ticket.id(),
                "ticketTypeId",
                ticket.ticketTypeId(),
                "title",
                ticket.title(),
                "status",
                ticket.status(),
                "createdBy",
                ticket.createdBy(),
                "createdAt",
                ticket.createdAt(),
                "updatedAt",
                ticket.updatedAt()
            )
        );
        return attributes;
    }
}
