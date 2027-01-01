package io.taskmigo.worker.email;

import com.rabbitmq.client.Channel;
import io.taskmigo.email.delivery.application.api.EmailDispatchService;
import io.taskmigo.email.delivery.application.api.EmailMessage;
import io.taskmigo.email.delivery.application.api.EmailSendResult;
import io.taskmigo.email.delivery.application.api.EmailTransmission;
import io.taskmigo.email.delivery.configuration.ConditionalOnEmailBroker;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

/// Handles one message at a time on each consumer: claim in a transaction, send without one, record the result.
@Component
@ConditionalOnEmailBroker
class EmailQueueListener {

    static final String WORK_ID = "email-work";
    static final String DEAD_LETTER_ID = "email-dead-letter";
    private static final Logger LOGGER = LoggerFactory.getLogger(EmailQueueListener.class);

    private final EmailDispatchService dispatch;
    private final SmtpEmailSender sender;
    private final EmailBackOff backOff = new EmailBackOff();

    EmailQueueListener(EmailDispatchService dispatch, SmtpEmailSender sender) {
        this.dispatch = dispatch;
        this.sender = sender;
    }

    @RabbitListener(
        id = WORK_ID,
        queues = "#{@emailQueues.work()}",
        autoStartup = "false",
        concurrency = "4",
        containerFactory = "emailListenerContainerFactory"
    )
    void onMessage(Message message, Channel channel) throws IOException {
        long tag = message.getMessageProperties().getDeliveryTag();
        Optional<EmailMessage> parsed = EmailMessage.parse(new String(message.getBody(), StandardCharsets.UTF_8));
        if (parsed.isEmpty()) {
            channel.basicAck(tag, false);
            return;
        }
        EmailMessage work = parsed.get();
        Optional<EmailTransmission> claimed;
        try {
            claimed = this.dispatch.claim(work.deliveryId(), work.attempt());
        } catch (RuntimeException exception) {
            // The failure can quote what a handler read, so only its type is logged.
            if (Outage.caused(exception)) {
                // An outage is not the message's fault, so it does not use up the delivery limit.
                LOGGER.warn("Email delivery {} waits: {}", work.deliveryId(), exception.getClass().getName());
                this.backOff.await();
                channel.basicNack(tag, false, true);
            } else {
                LOGGER.error(
                    "Claiming email delivery {} failed: {}",
                    work.deliveryId(),
                    exception.getClass().getName()
                );
                channel.basicReject(tag, true);
            }
            return;
        }
        this.backOff.reset();
        claimed.ifPresent(this::send);
        channel.basicAck(tag, false);
    }

    @RabbitListener(
        id = DEAD_LETTER_ID,
        queues = "#{@emailQueues.deadLetter()}",
        autoStartup = "false",
        containerFactory = "emailListenerContainerFactory"
    )
    void onDeadLetter(Message message, Channel channel) throws IOException {
        long tag = message.getMessageProperties().getDeliveryTag();
        Optional<EmailMessage> parsed = EmailMessage.parse(new String(message.getBody(), StandardCharsets.UTF_8));
        if (parsed.isPresent()) {
            EmailMessage dead = parsed.get();
            try {
                this.dispatch.deadLetter(dead.deliveryId(), dead.attempt());
            } catch (RuntimeException exception) {
                if (Outage.caused(exception)) {
                    this.backOff.await();
                    channel.basicNack(tag, false, true);
                    return;
                }
                // The sweeper ends a delivery that was marked and could not be ended here.
                LOGGER.error("Ending email delivery {} failed: {}", dead.deliveryId(), exception.getClass().getName());
            }
        }
        channel.basicAck(tag, false);
    }

    private void send(EmailTransmission transmission) {
        EmailSendResult result = this.sender.send(transmission);
        try {
            this.dispatch.complete(transmission.deliveryId(), transmission.attempt(), result);
        } catch (RuntimeException exception) {
            // Never sent again: the sweeper ends a delivery that stays Sending as Unknown.
            LOGGER.error(
                "Recording the result of email delivery {} failed: {}",
                transmission.deliveryId(),
                exception.getClass().getName()
            );
        }
    }
}
