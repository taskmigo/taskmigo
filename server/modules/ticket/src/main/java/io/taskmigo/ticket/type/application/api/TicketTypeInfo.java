package io.taskmigo.ticket.type.application.api;

import io.taskmigo.ticket.type.domain.OklchColor;
import io.taskmigo.ticket.type.domain.TicketTypeIcon;
import io.taskmigo.ticket.type.domain.TicketTypeStatus;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

/// Exposes stable Ticket Type metadata without leaking template storage details.
public record TicketTypeInfo(
    UUID id,
    String key,
    String name,
    TicketTypeStatus status,
    OklchColor color,
    TicketTypeIcon icon,
    Instant createdAt,
    Instant updatedAt,
    TicketTemplateInfo currentTemplate
) {
    public TicketTypeInfo {
        Objects.requireNonNull(id);
        Objects.requireNonNull(key);
        Objects.requireNonNull(name);
        Objects.requireNonNull(status);
        Objects.requireNonNull(color);
        Objects.requireNonNull(icon);
        Objects.requireNonNull(createdAt);
        Objects.requireNonNull(updatedAt);
        Objects.requireNonNull(currentTemplate);
    }
}
