package io.taskmigo.foundation.spring;

import io.taskmigo.foundation.spring.health.ReadinessCheck;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;

/// Opens the health port of an application that names one.
@AutoConfiguration
@ConditionalOnProperty("taskmigo.health.port")
public class HealthAutoConfiguration {

    @Bean
    HealthEndpoint healthEndpoint(@Value("${taskmigo.health.port}") int port, ObjectProvider<ReadinessCheck> checks) {
        return new HealthEndpoint(port, checks::orderedStream);
    }
}
