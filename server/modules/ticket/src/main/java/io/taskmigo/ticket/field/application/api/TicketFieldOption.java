package io.taskmigo.ticket.field.application.api;

import java.util.Map;
import java.util.Objects;

/// Exposes one ENUM option key published for a field together with its most recent labels.
public record TicketFieldOption(String key, Map<String, String> labels) {
    public TicketFieldOption {
        Objects.requireNonNull(key);
        Objects.requireNonNull(labels);
    }
}
