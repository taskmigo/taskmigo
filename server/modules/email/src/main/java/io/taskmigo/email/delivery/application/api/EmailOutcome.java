package io.taskmigo.email.delivery.application.api;

import io.taskmigo.email.EmailState;
import java.time.Instant;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// A change of a delivery that its feature learns: Retrying or a final state.
public record EmailOutcome(
    UUID deliveryId,
    EmailState state,
    @Nullable String reason,
    @Nullable Instant nextAttemptAt
) {}
