package io.taskmigo;

import java.io.IOException;
import java.util.stream.Stream;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.test.context.DynamicPropertyRegistrar;
import org.testcontainers.rabbitmq.RabbitMQContainer;

/// Gives a test context the RabbitMQ that Web does not start without. The contexts of one test run share it: no test
/// consumes from it, so a message that one leaves there reaches nobody.
@TestConfiguration(proxyBeanMethods = false)
public class RabbitTestConfiguration {

    private static final RabbitMQContainer BROKER = new RabbitMQContainer("rabbitmq:4.3-alpine");

    static {
        BROKER.start();
    }

    /// The same settings for a test that starts an application of its own.
    public static Stream<String> arguments() {
        return Stream.of(
            "--spring.rabbitmq.host=" + BROKER.getHost(),
            "--spring.rabbitmq.port=" + BROKER.getAmqpPort(),
            "--spring.rabbitmq.username=" + BROKER.getAdminUsername(),
            "--spring.rabbitmq.password=" + BROKER.getAdminPassword(),
            "--taskmigo.health.port=0"
        );
    }

    /// Runs `rabbitmqctl` in the shared broker.
    public static void control(String command) throws IOException, InterruptedException {
        var result = BROKER.execInContainer("rabbitmqctl", command);
        if (result.getExitCode() != 0) {
            throw new IllegalStateException("rabbitmqctl " + command + " failed: " + result.getStderr());
        }
    }

    @Bean
    DynamicPropertyRegistrar rabbitSettings() {
        return registry -> {
            registry.add("spring.rabbitmq.host", BROKER::getHost);
            registry.add("spring.rabbitmq.port", BROKER::getAmqpPort);
            registry.add("spring.rabbitmq.username", BROKER::getAdminUsername);
            registry.add("spring.rabbitmq.password", BROKER::getAdminPassword);
        };
    }
}
