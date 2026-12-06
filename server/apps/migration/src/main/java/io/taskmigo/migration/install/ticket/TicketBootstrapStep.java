package io.taskmigo.migration.install.ticket;

import io.taskmigo.migration.install.InstallContext;
import io.taskmigo.migration.install.InstallStep;
import io.taskmigo.ticket.application.api.TicketService;
import io.taskmigo.ticket.field.application.api.TicketFieldService;
import io.taskmigo.ticket.type.application.api.TicketFieldSpec;
import io.taskmigo.ticket.type.application.api.TicketTypeInfo;
import io.taskmigo.ticket.type.application.api.TicketTypeService;
import java.util.HashMap;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.springframework.stereotype.Component;

/// Creates ordinary Ticket configuration and optional example data only on first installation.
@Component
final class TicketBootstrapStep implements InstallStep {

    private final TicketSeedLoader seeds;
    private final TicketFieldService fields;
    private final TicketTypeService types;
    private final TicketService tickets;

    TicketBootstrapStep(
        TicketSeedLoader seeds,
        TicketFieldService fields,
        TicketTypeService types,
        TicketService tickets
    ) {
        this.seeds = seeds;
        this.fields = fields;
        this.types = types;
        this.tickets = tickets;
    }

    @Override
    public void execute(InstallContext context) {
        var seed = this.seeds.load();
        Map<String, UUID> fieldIds = new HashMap<>();
        for (var field : seed.ticketFields()) {
            fieldIds.put(field.key(), this.fields.create(field.key(), field.label(), field.type()).id());
        }

        Map<String, TicketTypeInfo> createdTypes = new HashMap<>();
        for (var type : seed.ticketTypes()) {
            var templateFields = type
                .fields()
                .stream()
                .map(field ->
                    new TicketFieldSpec(
                        Objects.requireNonNull(fieldIds.get(field.key()), "Unknown seed Ticket field: " + field.key()),
                        field.label(),
                        field.required(),
                        field.constraints()
                    )
                )
                .toList();
            createdTypes.put(type.key(), this.types.create(type.key(), type.name(), templateFields));
        }

        if (!this.seeds.examplesEnabled()) {
            return;
        }
        for (var ticket : seed.tickets()) {
            var type = Objects.requireNonNull(
                createdTypes.get(ticket.type()),
                "Unknown seed Ticket Type: " + ticket.type()
            );
            this.tickets.create(
                type.id(),
                ticket.title(),
                ticket.status(),
                ticket.customFields(),
                context.systemUserId(),
                type.currentTemplate().id()
            );
        }
    }
}
