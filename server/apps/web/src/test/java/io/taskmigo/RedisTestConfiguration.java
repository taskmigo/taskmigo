package io.taskmigo;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.testcontainers.containers.GenericContainer;

/// Connects a test context to a real Redis server of the supported release.
@TestConfiguration(proxyBeanMethods = false)
public class RedisTestConfiguration {

    @Bean
    @ServiceConnection(name = "redis")
    GenericContainer<?> redis() {
        var redis = new GenericContainer<>("redis:8.8.6-alpine");
        redis.withExposedPorts(6379);
        return redis;
    }
}
