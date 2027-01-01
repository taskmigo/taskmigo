package io.taskmigo.email.delivery.application.api;

import io.taskmigo.email.EmailTransport;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Everything that one attempt needs to talk to the mail server. It holds the password in memory only.
public record EmailTransmission(
    UUID deliveryId,
    int attempt,
    String host,
    int port,
    EmailTransport transport,
    String senderName,
    String senderAddress,
    @Nullable String replyTo,
    @Nullable String username,
    @Nullable String password,
    String recipient,
    String subject,
    String text
) {
    @Override
    public String toString() {
        return "EmailTransmission[" + this.deliveryId + ", attempt " + this.attempt + "]";
    }
}
