package io.taskmigo.email.delivery.configuration;

import io.taskmigo.email.delivery.application.api.EmailDispatchService;
import io.taskmigo.email.delivery.application.api.EmailQueues;
import io.taskmigo.email.delivery.domain.RetryPolicy;
import io.taskmigo.email.delivery.integration.BrokerProbe;
import io.taskmigo.email.delivery.integration.RabbitEmailPublisher;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.core.AmqpAdmin;
import org.springframework.amqp.core.Declarable;
import org.springframework.amqp.core.Declarables;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.amqp.rabbit.connection.ConnectionFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.core.env.Environment;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

/// Declares the queues, the publisher and the broker that every runtime application requires.
@Configuration(proxyBeanMethods = false)
@EnableAsync
@Import(BrokerSettingsCheck.class)
class EmailBrokerConfiguration {

    private static final int DELIVERY_LIMIT = 5;

    @Bean
    Declarables emailQueueDeclarations(EmailQueues queues, ObjectProvider<RetryPolicy> policy) {
        List<Declarable> declarations = new ArrayList<>();
        declarations.add(
            QueueBuilder.durable(queues.work())
                .quorum()
                .deliveryLimit(DELIVERY_LIMIT)
                .deadLetterExchange("")
                .deadLetterRoutingKey(queues.deadLetter())
                .build()
        );
        declarations.add(QueueBuilder.durable(queues.deadLetter()).quorum().build());
        List<Duration> delays = policy.getIfAvailable(() -> RetryPolicy.STANDARD).delays();
        for (int step = 1; step <= delays.size(); step++) {
            declarations.add(
                QueueBuilder.durable(queues.retry(step))
                    .quorum()
                    .ttl(Math.toIntExact(delays.get(step - 1).toMillis()))
                    .deadLetterExchange("")
                    .deadLetterRoutingKey(queues.work())
                    // A retry must not be lost on its way back: the broker keeps it until the work queue has it.
                    .withArgument("x-dead-letter-strategy", "at-least-once")
                    .withArgument("x-overflow", "reject-publish")
                    .build()
            );
        }
        return new Declarables(declarations);
    }

    @Bean
    RequiredBroker requiredBroker(
        Environment environment,
        ConnectionFactory connections,
        AmqpAdmin admin,
        @Value("${taskmigo.broker.startup-timeout:60s}") Duration startupLimit
    ) {
        return new RequiredBroker(environment, new BrokerProbe(connections, admin), startupLimit);
    }

    @Bean
    RabbitEmailPublisher rabbitEmailPublisher(
        RabbitTemplate rabbit,
        EmailQueues queues,
        ObjectProvider<EmailDispatchService> dispatch
    ) {
        rabbit.setMandatory(true);
        return new RabbitEmailPublisher(rabbit, queues, dispatch);
    }

    /// Bounded: a publication that finds no room stays in the outbox and is submitted again.
    @Bean
    ThreadPoolTaskExecutor emailPublisherExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setThreadNamePrefix("email-publisher-");
        executor.setCorePoolSize(2);
        executor.setMaxPoolSize(2);
        executor.setQueueCapacity(200);
        executor.setRejectedExecutionHandler((_, _) ->
            LoggerFactory.getLogger(EmailBrokerConfiguration.class).warn("Email publisher is full")
        );
        executor.setWaitForTasksToCompleteOnShutdown(true);
        executor.setAwaitTerminationSeconds(15);
        return executor;
    }
}
