package io.taskmigo.migration.install.ticket;

import io.taskmigo.identity.user.AuthenticationInfo;
import io.taskmigo.identity.user.SystemUser;
import io.taskmigo.identity.user.application.api.UserService;
import io.taskmigo.migration.install.InstallStep;
import io.taskmigo.organization.model.OwnershipContext;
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

/// Creates ordinary Ticket configuration and optional example data in the default Organization, only on first
/// installation.
@Component
final class TicketBootstrapStep implements InstallStep {

    private final TicketSeedLoader seeds;
    private final UserService users;
    private final TicketFieldService fields;
    private final TicketTypeService types;
    private final TicketService tickets;

    TicketBootstrapStep(
        TicketSeedLoader seeds,
        UserService users,
        TicketFieldService fields,
        TicketTypeService types,
        TicketService tickets
    ) {
        this.seeds = seeds;
        this.users = users;
        this.fields = fields;
        this.types = types;
        this.tickets = tickets;
    }

    @Override
    public void execute() {
        OwnershipContext owner = OwnershipContext.defaultOrganization();
        var seed = this.seeds.load();
        Map<String, UUID> fieldIds = new HashMap<>();
        for (var field : seed.ticketFields()) {
            fieldIds.put(field.key(), this.fields.create(owner, field.key(), field.labels(), field.type()).id());
        }

        Map<String, TicketTypeInfo> createdTypes = new HashMap<>();
        for (var type : seed.ticketTypes()) {
            var templateFields = type
                .fields()
                .stream()
                .map(field ->
                    new TicketFieldSpec(
                        Objects.requireNonNull(fieldIds.get(field.key()), "Unknown seed Ticket field: " + field.key()),
                        field.labels(),
                        field.required(),
                        field.constraints()
                    )
                )
                .toList();
            createdTypes.put(type.key(), this.types.create(owner, type.key(), type.name(), templateFields));
        }

        if (!this.seeds.examplesEnabled() || seed.tickets().isEmpty()) {
            return;
        }
        UUID systemUserId = this.users
            .findForAuthentication(SystemUser.USERNAME)
            .filter(AuthenticationInfo::active)
            .orElseThrow(() -> new IllegalStateException("Active System User is required to create the example Ticket"))
            .id();
        for (var ticket : seed.tickets()) {
            var type = Objects.requireNonNull(
                createdTypes.get(ticket.type()),
                "Unknown seed Ticket Type: " + ticket.type()
            );
            this.tickets.create(
                owner,
                type.id(),
                ticket.title(),
                ticket.status(),
                ticket.customFields(),
                systemUserId,
                type.currentTemplate().id()
            );
        }
    }
}
