package io.taskmigo.email.delivery.application;

import io.taskmigo.email.delivery.domain.Delivery;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/// Stores deliveries.
public interface DeliveryRepository {
    Optional<Delivery> find(UUID id);

    Optional<Delivery> findForUpdate(UUID id);

    void add(Delivery delivery);

    void save(Delivery delivery);

    /// Unfinished deliveries that may need the sweeper: sending too long, past their latest time, dead-lettered or
    /// waiting longer than the given time without a pending publication.
    List<UUID> findSweepCandidates(Instant now, Instant sendingBefore, Instant waitingBefore, int limit);

    /// How many deliveries of the template the requester asked for after the given time.
    long countRequested(UUID requesterId, String template, Instant after);

    /// Deliveries of which the User is the recipient or the requester.
    List<UUID> findIdsOfUser(UUID userId);

    List<UUID> findIdsFinishedBefore(Instant before, int limit);

    void delete(List<UUID> ids);

    Optional<Instant> oldestUnfinished();
}
