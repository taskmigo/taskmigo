package io.taskmigo.ticket.type.application;

import io.taskmigo.ticket.type.domain.TicketType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/// Persists Ticket Type aggregates without exposing storage mechanics to application services.
///
/// Every lookup names the owning Organization, and a Type of another one is reported as absent.
public interface TicketTypeRepository {
    @SuppressWarnings("NullableProblems")
    void save(TicketType ticketType);

    @SuppressWarnings("NullableProblems")
    Optional<TicketType> findById(UUID ownerId, UUID id);

    /// Loads the known Types among the supplied IDs in bulk.
    @SuppressWarnings("NullableProblems")
    List<TicketType> findAllById(UUID ownerId, Collection<UUID> ids);

    @SuppressWarnings("NullableProblems")
    boolean existsByKey(UUID ownerId, String key);

    /// Acquires an exclusive lock for Type or template mutations.
    @SuppressWarnings("NullableProblems")
    Optional<TicketType> lockById(UUID ownerId, UUID id);

    /// Pins the current template during creation without serializing independent Ticket creates.
    @SuppressWarnings("NullableProblems")
    Optional<TicketType> lockForCreation(UUID ownerId, UUID id);

    @SuppressWarnings("NullableProblems")
    List<TicketType> findAll(UUID ownerId);
}
