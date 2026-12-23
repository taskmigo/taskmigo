package io.taskmigo.ticket.type.application.api;

import io.taskmigo.ticket.field.application.api.TicketFieldType;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

/// Exposes one resolved custom field in a Ticket template revision.
public record TicketFieldInfo(
    UUID fieldId,
    String key,
    Map<String, String> labels,
    TicketFieldType dataType,
    boolean required,
    Map<String, Object> constraints
) {
    public TicketFieldInfo {
        Objects.requireNonNull(fieldId);
        Objects.requireNonNull(key);
        Objects.requireNonNull(labels);
        Objects.requireNonNull(dataType);
        constraints = Map.copyOf(Objects.requireNonNull(constraints));
    }
}
