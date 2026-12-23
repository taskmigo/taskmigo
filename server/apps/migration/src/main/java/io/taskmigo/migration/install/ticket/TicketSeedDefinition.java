package io.taskmigo.migration.install.ticket;

import io.taskmigo.ticket.field.application.api.TicketFieldType;
import java.util.List;
import java.util.Map;
import org.jspecify.annotations.Nullable;

/// Declares the editable Ticket configuration and optional first-install example.
public record TicketSeedDefinition(List<TicketField> ticketFields, List<TicketType> ticketTypes, List<Ticket> tickets) {
    public TicketSeedDefinition {
        ticketFields = List.copyOf(ticketFields);
        ticketTypes = List.copyOf(ticketTypes);
        tickets = List.copyOf(tickets);
        if (tickets.size() > 1) {
            throw new IllegalArgumentException("At most one example Ticket is supported");
        }
    }

    /// Defines a shared field to register on first installation.
    public record TicketField(String key, Map<String, String> labels, TicketFieldType type) {}

    /// References a registered field by key in a Type's initial template.
    public record TicketFieldReference(
        String key,
        @Nullable Map<String, String> labels,
        boolean required,
        Map<String, Object> constraints
    ) {
        public TicketFieldReference(
            String key,
            @Nullable Map<String, String> labels,
            boolean required,
            @Nullable Map<String, Object> constraints
        ) {
            this.key = key;
            this.labels = labels;
            this.required = required;
            this.constraints = constraints == null ? Map.of() : Map.copyOf(constraints);
        }
    }

    /// Defines a Type and its initial active template on first installation.
    public record TicketType(String key, String name, List<TicketFieldReference> fields) {
        public TicketType {
            fields = values(fields);
        }
    }

    /// Defines an optional example Ticket and its custom field values.
    public record Ticket(String type, String title, String status, Map<String, Object> customFields) {
        public Ticket {
            customFields = Map.copyOf(customFields);
        }
    }

    private static <T> List<T> values(@Nullable List<T> values) {
        return values == null ? List.of() : List.copyOf(values);
    }
}
