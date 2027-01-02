package io.taskmigo.worker.email;

import io.taskmigo.email.delivery.configuration.RequiredBroker;
import java.util.List;
import java.util.Objects;
import java.util.concurrent.TimeUnit;
import org.springframework.amqp.core.MessageListenerContainer;
import org.springframework.amqp.rabbit.listener.RabbitListenerEndpointRegistry;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/// Starts the consumers on a broker that is new enough, and stops them within seconds of finding an older one, which
/// would lose retries.
@Component
class EmailBrokerGuard {

    private static final List<String> CONSUMERS = List.of(
        EmailQueueListener.WORK_ID,
        EmailQueueListener.DEAD_LETTER_ID
    );

    private final RequiredBroker broker;
    private final RabbitListenerEndpointRegistry listeners;

    EmailBrokerGuard(RequiredBroker broker, RabbitListenerEndpointRegistry listeners) {
        this.broker = broker;
        this.listeners = listeners;
    }

    @Scheduled(fixedDelay = 5, timeUnit = TimeUnit.SECONDS)
    void followBroker() {
        List<MessageListenerContainer> consumers = CONSUMERS.stream().map(this::consumer).toList();
        if (this.broker.unsupported()) {
            consumers
                .stream()
                .filter(MessageListenerContainer::isRunning)
                .forEach(container -> container.stop(() -> {}));
        } else if (this.broker.usable()) {
            consumers
                .stream()
                .filter(container -> !container.isRunning())
                .forEach(MessageListenerContainer::start);
        }
    }

    private MessageListenerContainer consumer(String id) {
        return Objects.requireNonNull(this.listeners.getListenerContainer(id), id);
    }
}
