package io.taskmigo.ticket.field.application.api;

import io.taskmigo.query.QueryOperator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

/// Exposes stable field identity, lifecycle and supported query capabilities.
///
/// Published options list every ENUM key that any template version has ever used for this field.
public record RegisteredTicketField(
    UUID id,
    String key,
    Map<String, String> labels,
    TicketFieldType dataType,
    TicketFieldStatus status,
    List<QueryOperator> operators,
    boolean sortable,
    boolean nullable,
    List<TicketFieldOption> publishedOptions
) {
    public RegisteredTicketField {
        Objects.requireNonNull(id);
        Objects.requireNonNull(key);
        Objects.requireNonNull(labels);
        Objects.requireNonNull(dataType);
        Objects.requireNonNull(status);
        operators = List.copyOf(Objects.requireNonNull(operators));
        publishedOptions = List.copyOf(Objects.requireNonNull(publishedOptions));
    }
}
