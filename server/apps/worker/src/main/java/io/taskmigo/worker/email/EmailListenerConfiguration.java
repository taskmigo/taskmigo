package io.taskmigo.worker.email;

import io.taskmigo.email.delivery.configuration.ConditionalOnEmailBroker;
import java.time.Duration;
import org.springframework.amqp.core.AcknowledgeMode;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageProperties;
import org.springframework.amqp.rabbit.config.SimpleRabbitListenerContainerFactory;
import org.springframework.amqp.rabbit.connection.ConnectionFactory;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
@ConditionalOnEmailBroker
class EmailListenerConfiguration {

    /// Long enough for the send that is running to finish, so that a shutdown leaves nothing Unknown.
    private static final long SHUTDOWN_MILLIS = 75_000;

    @Bean
    SmtpEmailSender smtpEmailSender(@Value("${taskmigo.email.ca-file:}") String authorities) {
        return new SmtpEmailSender(authorities, Duration.ofSeconds(10), Duration.ofSeconds(30), Duration.ofSeconds(60));
    }

    @Bean
    SimpleRabbitListenerContainerFactory emailListenerContainerFactory(ConnectionFactory connections) {
        SimpleRabbitListenerContainerFactory factory = new SimpleRabbitListenerContainerFactory();
        factory.setConnectionFactory(connections);
        // What is on a queue is untrusted. The default converter would act on the content type that the publisher
        // claims, and a message that it refuses would be neither acknowledged nor rejected.
        factory.setMessageConverter(new RawBody());
        factory.setAcknowledgeMode(AcknowledgeMode.MANUAL);
        factory.setPrefetchCount(1);
        factory.setContainerCustomizer(container -> container.setShutdownTimeout(SHUTDOWN_MILLIS));
        return factory;
    }

    /// Gives every message to the listener as the bytes that arrived, whatever its headers claim.
    private static final class RawBody implements MessageConverter {

        @Override
        public Object fromMessage(Message message) {
            return message.getBody();
        }

        @Override
        public Message toMessage(Object object, MessageProperties properties) {
            throw new UnsupportedOperationException("The consumers of email send nothing");
        }
    }
}
