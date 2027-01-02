package io.taskmigo.email.testsend.application.api;

import io.taskmigo.email.EmailState;
import java.time.Instant;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// The one last test of the Instance.
///
/// @param earlierConfiguration whether the mail server changed after this test was requested
public record LastTest(
    UUID deliveryId,
    @Nullable String address,
    EmailState state,
    @Nullable String reason,
    Instant requestedAt,
    @Nullable Instant nextAttemptAt,
    boolean earlierConfiguration
) {
    @Override
    public String toString() {
        return "LastTest[" + this.deliveryId + ", " + this.state + "]";
    }
}
