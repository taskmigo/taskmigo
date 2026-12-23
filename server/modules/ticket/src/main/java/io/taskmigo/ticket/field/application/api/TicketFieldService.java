package io.taskmigo.ticket.field.application.api;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Defines the management operations for shared Ticket fields.
public interface TicketFieldService {
    /// Registers a unique key and immutable data type.
    RegisteredTicketField create(String key, Map<String, String> labels, TicketFieldType dataType);

    RegisteredTicketField get(UUID id);

    List<RegisteredTicketField> list();

    /// Updates the default labels or archives a field without changing its identity.
    ///
    /// Languages missing from the labels keep their text; a null or blank translation removes it.
    RegisteredTicketField update(
        UUID id,
        @Nullable Map<String, ? extends @Nullable String> labels,
        @Nullable TicketFieldStatus status
    );
}
