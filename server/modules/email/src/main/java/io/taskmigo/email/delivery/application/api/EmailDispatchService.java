package io.taskmigo.email.delivery.application.api;

import java.util.Optional;
import java.util.UUID;

/// Moves a delivery along as its queue messages arrive.
public interface EmailDispatchService {
    /// Marks the attempt as being sent and returns what to send, or empty when there is nothing to send.
    Optional<EmailTransmission> claim(UUID deliveryId, int attempt);

    /// Records the result of a claimed attempt. A result that arrives after the delivery moved on is ignored.
    void complete(UUID deliveryId, int attempt, EmailSendResult result);

    /// Ends a delivery whose message the broker gave up on.
    void deadLetter(UUID deliveryId, int attempt);

    /// Records that the broker confirmed the message of an attempt.
    void published(UUID deliveryId, int attempt);
}
