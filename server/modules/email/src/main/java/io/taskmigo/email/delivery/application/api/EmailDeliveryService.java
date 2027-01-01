package io.taskmigo.email.delivery.application.api;

import java.util.UUID;

/// Lets a feature ask for email. A request joins the transaction of the business change that causes it.
public interface EmailDeliveryService {
    /// Whether the deployment has a broker to deliver through.
    boolean available();

    /// Stores the request and its publication.
    UUID request(EmailRequest request);

    /// Cancels a delivery that still waits. One that is being sent or has its outcome is left alone.
    void cancel(UUID deliveryId, String reason);
}
