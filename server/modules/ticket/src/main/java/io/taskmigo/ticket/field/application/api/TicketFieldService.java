package io.taskmigo.ticket.field.application.api;

import io.taskmigo.organization.model.OwnershipContext;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Defines the management operations for the Ticket fields that all Ticket Types of one owner share.
///
/// A field of another owner is reported as unknown. Changes fail with a conflict while the owner is archived.
public interface TicketFieldService {
    /// Registers a unique key and immutable data type.
    RegisteredTicketField create(
        OwnershipContext owner,
        String key,
        Map<String, String> labels,
        TicketFieldType dataType
    );

    RegisteredTicketField get(OwnershipContext owner, UUID id);

    List<RegisteredTicketField> list(OwnershipContext owner);

    /// Returns the keys that any Organization has registered, in one read however many Organizations there are.
    Set<String> organizationKeys();

    /// Returns the keys that any Project has registered, in one read however many Projects there are.
    Set<String> projectKeys();

    /// Updates the default labels or archives a field without changing its identity.
    ///
    /// Languages missing from the labels keep their text; a null or blank translation removes it.
    RegisteredTicketField update(
        OwnershipContext owner,
        UUID id,
        @Nullable Map<String, ? extends @Nullable String> labels,
        @Nullable TicketFieldStatus status
    );
}
