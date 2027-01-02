package io.taskmigo.worker.email;

import io.taskmigo.email.delivery.configuration.ConditionalOnEmailBroker;
import java.util.List;
import java.util.Objects;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.core.MessageListenerContainer;
import org.springframework.amqp.rabbit.connection.Connection;
import org.springframework.amqp.rabbit.connection.ConnectionFactory;
import org.springframework.amqp.rabbit.listener.RabbitListenerEndpointRegistry;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/// Starts the consumers once the broker is reachable and new enough. An older broker is reported and not consumed,
/// because its queues would lose retries.
@Component
@ConditionalOnEmailBroker
class EmailBrokerGuard {

    private static final Logger LOGGER = LoggerFactory.getLogger(EmailBrokerGuard.class);
    private static final List<String> CONSUMERS = List.of(
        EmailQueueListener.WORK_ID,
        EmailQueueListener.DEAD_LETTER_ID
    );

    private final ConnectionFactory connections;
    private final RabbitListenerEndpointRegistry listeners;
    private boolean reported;

    EmailBrokerGuard(ConnectionFactory connections, RabbitListenerEndpointRegistry listeners) {
        this.connections = connections;
        this.listeners = listeners;
    }

    @Scheduled(fixedDelay = 10, timeUnit = TimeUnit.SECONDS)
    void startWhenSupported() {
        List<MessageListenerContainer> stopped = CONSUMERS.stream()
            .map(this::consumer)
            .filter(container -> !container.isRunning())
            .toList();
        if (stopped.isEmpty()) {
            return;
        }
        String version;
        try (Connection connection = this.connections.createConnection()) {
            version = String.valueOf(
                Objects.requireNonNull(connection.getDelegate()).getServerProperties().get("version")
            );
        } catch (AmqpException exception) {
            LOGGER.warn("RabbitMQ is not reachable: {}", exception.getClass().getName());
            return;
        }
        if (!BrokerVersion.isSupported(version)) {
            if (!this.reported) {
                LOGGER.error("RabbitMQ {} is older than {}: email is not consumed", version, BrokerVersion.MINIMUM);
                this.reported = true;
            }
            return;
        }
        stopped.forEach(MessageListenerContainer::start);
    }

    private MessageListenerContainer consumer(String id) {
        return Objects.requireNonNull(this.listeners.getListenerContainer(id), id);
    }
}
