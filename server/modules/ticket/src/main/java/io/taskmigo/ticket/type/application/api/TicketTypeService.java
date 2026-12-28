package io.taskmigo.ticket.type.application.api;

import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.ticket.type.domain.OklchColor;
import io.taskmigo.ticket.type.domain.TicketTypeIcon;
import io.taskmigo.ticket.type.domain.TicketTypeStatus;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Defines Ticket Type metadata and versioned custom-template use cases of one owner.
///
/// A Type or Field of another owner is reported as unknown. Changes fail with a conflict while the owner is archived.
public interface TicketTypeService {
    TicketTypeInfo create(OwnershipContext owner, String key, String name, List<TicketFieldSpec> fields);

    /// Creates a Type with its initial template and independently configurable appearance.
    TicketTypeInfo create(
        OwnershipContext owner,
        String key,
        String name,
        List<TicketFieldSpec> fields,
        OklchColor color,
        @Nullable TicketTypeIcon icon
    );

    TicketTypeInfo get(OwnershipContext owner, UUID id);

    List<TicketTypeInfo> list(OwnershipContext owner);

    TicketTypeInfo update(OwnershipContext owner, UUID id, @Nullable String name, @Nullable TicketTypeStatus status);

    /// Updates only supplied metadata, preserving schema ownership and all template versions.
    TicketTypeInfo update(
        OwnershipContext owner,
        UUID id,
        @Nullable String name,
        @Nullable TicketTypeStatus status,
        @Nullable OklchColor color,
        @Nullable TicketTypeIcon icon
    );

    TicketTemplateInfo createTemplate(
        OwnershipContext owner,
        UUID ticketTypeId,
        UUID expectedTemplateVersionId,
        List<TicketFieldSpec> fields
    );

    List<TicketTemplateInfo> listTemplates(OwnershipContext owner, UUID ticketTypeId);

    TicketTemplateInfo getTemplate(OwnershipContext owner, UUID ticketTypeId, UUID versionId);
}
