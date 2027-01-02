package io.taskmigo.email.delivery.configuration;

import org.springframework.context.annotation.Condition;
import org.springframework.context.annotation.ConditionContext;
import org.springframework.core.env.Environment;
import org.springframework.core.type.AnnotatedTypeMetadata;

/// Whether the deployment names a RabbitMQ. Without it nothing connects to a broker, not even to a default one.
public final class BrokerSet implements Condition {

    public static boolean in(Environment environment) {
        return (
            !environment.getProperty("spring.rabbitmq.host", "").isBlank() ||
            !environment.getProperty("spring.rabbitmq.addresses", "").isBlank()
        );
    }

    @Override
    public boolean matches(ConditionContext context, AnnotatedTypeMetadata metadata) {
        return in(context.getEnvironment());
    }
}
