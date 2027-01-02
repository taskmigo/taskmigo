package io.taskmigo.email.delivery.configuration;

import java.io.Serial;

/// Stops an application at its start because of its RabbitMQ. It carries no cause, because the messages of a client
/// library can quote the configuration.
public final class BrokerUnusableException extends IllegalStateException {

    @Serial
    private static final long serialVersionUID = 1L;

    BrokerUnusableException(String message) {
        super(message);
    }
}
