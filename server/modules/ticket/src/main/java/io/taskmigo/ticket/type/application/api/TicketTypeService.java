package io.taskmigo.ticket.type.application.api;

import io.taskmigo.ticket.type.domain.OklchColor;
import io.taskmigo.ticket.type.domain.TicketTypeIcon;
import io.taskmigo.ticket.type.domain.TicketTypeStatus;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Defines Ticket Type metadata and versioned custom-template use cases.
public interface TicketTypeService {
    TicketTypeInfo create(String key, String name, List<TicketFieldSpec> fields);

    /// Creates a Type with its initial template and independently configurable appearance.
    TicketTypeInfo create(
        String key,
        String name,
        List<TicketFieldSpec> fields,
        OklchColor color,
        @Nullable TicketTypeIcon icon
    );

    TicketTypeInfo get(UUID id);

    List<TicketTypeInfo> list();

    TicketTypeInfo update(UUID id, @Nullable String name, @Nullable TicketTypeStatus status);

    /// Updates only supplied metadata, preserving schema ownership and all template versions.
    TicketTypeInfo update(
        UUID id,
        @Nullable String name,
        @Nullable TicketTypeStatus status,
        @Nullable OklchColor color,
        @Nullable TicketTypeIcon icon
    );

    TicketTemplateInfo createTemplate(UUID ticketTypeId, UUID expectedTemplateVersionId, List<TicketFieldSpec> fields);

    List<TicketTemplateInfo> listTemplates(UUID ticketTypeId);

    TicketTemplateInfo getTemplate(UUID ticketTypeId, UUID versionId);
}
