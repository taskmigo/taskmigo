package io.taskmigo.email.delivery.application;

import io.taskmigo.email.delivery.application.api.EmailDispatchService;
import io.taskmigo.email.delivery.application.api.EmailSendResult;
import io.taskmigo.email.delivery.application.api.EmailTransmission;
import java.util.Optional;
import java.util.UUID;

/// Runs each step in its own transaction, so that no database connection is held while mail is sent.
public final class DefaultEmailDispatchService implements EmailDispatchService {

    private final DeliveryTransitions transitions;
    private final EmailMetrics metrics;

    public DefaultEmailDispatchService(DeliveryTransitions transitions, EmailMetrics metrics) {
        this.transitions = transitions;
        this.metrics = metrics;
    }

    @Override
    public Optional<EmailTransmission> claim(UUID deliveryId, int attempt) {
        return this.transitions.claim(deliveryId, attempt);
    }

    @Override
    public void complete(UUID deliveryId, int attempt, EmailSendResult result) {
        this.transitions.complete(deliveryId, attempt, result);
    }

    @Override
    public void deadLetter(UUID deliveryId, int attempt) {
        // Marked first: a delivery that cannot be ended now is never published again, and the sweeper ends it.
        if (this.transitions.markDeadLettered(deliveryId, attempt)) {
            this.metrics.deadLettered();
            this.transitions.failDeadLettered(deliveryId);
        }
    }

    @Override
    public void published(UUID deliveryId, int attempt) {
        this.transitions.published(deliveryId, attempt);
    }
}
