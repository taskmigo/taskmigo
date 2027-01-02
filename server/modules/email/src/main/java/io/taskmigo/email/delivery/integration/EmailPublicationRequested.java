package io.taskmigo.email.delivery.integration;

import java.util.UUID;

/// The event that the outbox stores until the broker confirmed its message.
public record EmailPublicationRequested(UUID deliveryId, int attempt, int retryStep) {}
