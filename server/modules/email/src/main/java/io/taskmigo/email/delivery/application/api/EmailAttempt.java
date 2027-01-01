package io.taskmigo.email.delivery.application.api;

import java.time.Instant;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// What a handler knows about the delivery it acts on.
///
/// @param requestedVersion the mail server version that the request named
/// @param currentVersion the mail server version that this attempt would use
public record EmailAttempt(
    UUID deliveryId,
    String template,
    @Nullable UUID recipientUserId,
    @Nullable UUID requesterId,
    @Nullable String recipientAddress,
    String language,
    Instant requestedAt,
    @Nullable Long requestedVersion,
    @Nullable Long currentVersion
) {
    @Override
    public String toString() {
        return "EmailAttempt[" + this.deliveryId + "]";
    }
}
