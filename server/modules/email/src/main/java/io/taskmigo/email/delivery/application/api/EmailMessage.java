package io.taskmigo.email.delivery.application.api;

import java.util.Optional;
import java.util.UUID;

/// The whole content of a queue message. The broker is not trusted: the database decides everything else.
public record EmailMessage(UUID deliveryId, int attempt) {
    private static final int MAX_LENGTH = 64;

    public String body() {
        return this.deliveryId + " " + this.attempt;
    }

    public static Optional<EmailMessage> parse(String body) {
        int separator = body.indexOf(' ');
        if (body.length() > MAX_LENGTH || separator < 0) {
            return Optional.empty();
        }
        try {
            return Optional.of(
                new EmailMessage(
                    UUID.fromString(body.substring(0, separator)),
                    Integer.parseInt(body.substring(separator + 1))
                )
            );
        } catch (IllegalArgumentException exception) {
            return Optional.empty();
        }
    }
}
