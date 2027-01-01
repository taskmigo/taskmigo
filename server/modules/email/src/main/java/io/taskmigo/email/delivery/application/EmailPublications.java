package io.taskmigo.email.delivery.application;

import java.util.UUID;

/// Publishes the message of an attempt after the current transaction commits.
public interface EmailPublications {
    /// @param retryStep 0 to send at once, or the number of the delay to wait for first
    void publish(UUID deliveryId, int attempt, int retryStep);

    boolean available();

    /// Submits again the publications that the broker has not confirmed after a minute.
    void resubmitIncomplete();
}
