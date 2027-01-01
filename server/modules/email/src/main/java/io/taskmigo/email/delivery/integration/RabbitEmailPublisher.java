package io.taskmigo.email.delivery.integration;

import io.taskmigo.email.delivery.application.api.EmailDispatchService;
import io.taskmigo.email.delivery.application.api.EmailMessage;
import io.taskmigo.email.delivery.application.api.EmailQueues;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.UUID;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageBuilder;
import org.springframework.amqp.core.MessageDeliveryMode;
import org.springframework.amqp.rabbit.connection.CorrelationData;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.scheduling.annotation.Async;
import org.springframework.transaction.event.TransactionalEventListener;

/// Publishes after the commit, without holding a database connection while it waits for the broker.
///
/// The publication stays incomplete, and is submitted again, unless the broker confirmed the message and did not
/// return it.
public class RabbitEmailPublisher {

    private static final Duration CONFIRM_TIMEOUT = Duration.ofSeconds(10);

    private final RabbitTemplate rabbit;
    private final EmailQueues queues;
    private final ObjectProvider<EmailDispatchService> dispatch;

    public RabbitEmailPublisher(
        RabbitTemplate rabbit,
        EmailQueues queues,
        ObjectProvider<EmailDispatchService> dispatch
    ) {
        this.rabbit = rabbit;
        this.queues = queues;
        this.dispatch = dispatch;
    }

    @Async("emailPublisherExecutor")
    @TransactionalEventListener
    public void publish(EmailPublicationRequested publication) {
        String queue = publication.retryStep() == 0 ? this.queues.work() : this.queues.retry(publication.retryStep());
        this.send(queue, new EmailMessage(publication.deliveryId(), publication.attempt()));
        this.dispatch.getObject().published(publication.deliveryId(), publication.attempt());
    }

    private void send(String queue, EmailMessage content) {
        Message message = MessageBuilder.withBody(content.body().getBytes(StandardCharsets.UTF_8))
            .setContentType("text/plain")
            .setDeliveryMode(MessageDeliveryMode.PERSISTENT)
            .build();
        CorrelationData correlation = new CorrelationData(UUID.randomUUID().toString());
        this.rabbit.send("", queue, message, correlation);
        try {
            var confirm = correlation.getFuture().get(CONFIRM_TIMEOUT.toMillis(), TimeUnit.MILLISECONDS);
            if (!confirm.ack() || correlation.getReturned() != null) {
                throw new IllegalStateException("The broker did not accept the message for " + queue);
            }
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Interrupted while waiting for the broker", exception);
        } catch (ExecutionException | TimeoutException exception) {
            throw new IllegalStateException("The broker did not confirm the message for " + queue, exception);
        }
    }
}
