package io.taskmigo.web.oauth;

import java.nio.file.Path;
import java.time.Duration;
import java.util.concurrent.ThreadLocalRandom;
import java.util.stream.IntStream;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.wait.strategy.Wait;
import org.testcontainers.utility.MountableFile;

/// A Redis primary, its replica and three Sentinels that name the primary, with the documented permissions.
final class RedisSentinel implements AutoCloseable {

    private static final int PROCESSES = 5;

    private final int basePort;
    private final GenericContainer<?> container;

    private RedisSentinel(int basePort) {
        this.basePort = basePort;
        this.container = new GenericContainer<>("redis:8.8.6-alpine");
        this.container
            .withEnv("REDIS_MODE", "sentinel")
            .withEnv("REDIS_BASE_PORT", Integer.toString(basePort))
            .withEnv("REDIS_WEB_PASSWORD", "web-password")
            .withEnv("REDIS_CLIENT_PASSWORD", "client-password")
            .withEnv("REDIS_SENTINEL_PASSWORD", "sentinel-password")
            .withCopyFileToContainer(MountableFile.forHostPath(Path.of("../../../deploy/redis/start.sh")), "/start.sh")
            .withCommand("sh", "/start.sh")
            .waitingFor(Wait.forLogMessage(".*is ready.*", 1).withStartupTimeout(Duration.ofMinutes(1)));
        // Every process announces the port that it listens on, so the published ports must be the same ones.
        this.container.setPortBindings(
            IntStream.range(basePort, basePort + PROCESSES)
                .mapToObj(port -> "127.0.0.1:" + port + ":" + port)
                .toList()
        );
    }

    static RedisSentinel start() {
        var redis = new RedisSentinel(ThreadLocalRandom.current().nextInt(20_000, 30_000));
        redis.container.start();
        return redis;
    }

    /// The settings that the Helm chart passes to Spring Boot.
    String[] settings() {
        var sentinels = IntStream.range(this.basePort + 2, this.basePort + PROCESSES)
            .mapToObj(port -> "127.0.0.1:" + port)
            .toList();
        return new String[] {
            "--spring.data.redis.username=web",
            "--spring.data.redis.password=web-password",
            "--spring.data.redis.sentinel.master=taskmigo",
            "--spring.data.redis.sentinel.nodes=" + String.join(",", sentinels),
            "--spring.data.redis.sentinel.username=sentinel",
            "--spring.data.redis.sentinel.password=sentinel-password",
        };
    }

    /// Kills the primary without any shutdown.
    void losePrimary() throws Exception {
        this.container.execInContainer("pkill", "-9", "-f", "redis-server.*:" + this.basePort);
    }

    @Override
    public void close() {
        this.container.close();
    }
}
