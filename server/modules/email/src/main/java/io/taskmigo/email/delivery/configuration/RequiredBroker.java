package io.taskmigo.email.delivery.configuration;

import io.taskmigo.email.delivery.integration.BrokerProbe;
import io.taskmigo.email.delivery.integration.BrokerStatus;
import io.taskmigo.foundation.spring.health.ReadinessCheck;
import java.time.Duration;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.context.SmartLifecycle;
import org.springframework.core.env.Environment;

/// RabbitMQ as a part of the application that it cannot do without.
///
/// The start fails unless the settings are complete and a supported broker accepts them within the startup limit. A
/// running application keeps checking: an outage makes it not ready, never not alive, and needs no restart.
public class RequiredBroker implements SmartInitializingSingleton, SmartLifecycle, ReadinessCheck {

    private static final Logger LOGGER = LoggerFactory.getLogger(RequiredBroker.class);
    private static final Duration CHECK_EVERY = Duration.ofSeconds(5);
    /// A check that does not come back counts as a failed one after this long.
    private static final Duration STALE_AFTER = Duration.ofSeconds(15);
    private static final Duration RETRY_EVERY = Duration.ofSeconds(1);

    private final Environment environment;
    private final BrokerProbe probe;
    private final Duration startupLimit;
    private volatile BrokerStatus status = BrokerStatus.USABLE;
    private volatile long usableAt;
    private @Nullable ScheduledExecutorService checks;

    RequiredBroker(Environment environment, BrokerProbe probe, Duration startupLimit) {
        this.environment = environment;
        this.probe = probe;
        this.startupLimit = startupLimit;
    }

    /// Whether the last check reached a broker that it can use.
    public boolean usable() {
        return this.status.usable();
    }

    /// Whether the last check found a broker that is older than the supported one.
    public boolean unsupported() {
        return this.status.problem() == BrokerStatus.Problem.VERSION_UNSUPPORTED;
    }

    @Override
    public boolean ready() {
        return this.usable() && System.nanoTime() - this.usableAt < STALE_AFTER.toNanos();
    }

    /// Runs before the application serves a request or consumes a message.
    @Override
    public void afterSingletonsInstantiated() {
        BrokerSettings.requireComplete(this.environment);
        long deadline = System.nanoTime() + this.startupLimit.toNanos();
        while (true) {
            BrokerStatus found = this.probe.check();
            if (found.usable()) {
                found = this.probe.declareQueues();
            }
            if (found.usable()) {
                this.usableAt = System.nanoTime();
                return;
            }
            if (found.problem().lasting() || System.nanoTime() >= deadline) {
                throw new BrokerUnusableException(found.explanation());
            }
            LOGGER.warn("Waiting for RabbitMQ: {}", found.explanation());
            pause();
        }
    }

    @Override
    public synchronized void start() {
        ScheduledExecutorService executor = Executors.newSingleThreadScheduledExecutor(
            Thread.ofPlatform().name("broker-check").daemon().factory()
        );
        executor.scheduleWithFixedDelay(this::observe, 0, CHECK_EVERY.toMillis(), TimeUnit.MILLISECONDS);
        this.checks = executor;
    }

    @Override
    public synchronized void stop() {
        ScheduledExecutorService executor = this.checks;
        if (executor != null) {
            executor.shutdownNow();
            this.checks = null;
        }
    }

    @Override
    public synchronized boolean isRunning() {
        return this.checks != null;
    }

    private void observe() {
        BrokerStatus found = this.probe.check();
        BrokerStatus previous = this.status;
        // A broker that comes back may have lost the queues, so it is usable only once they are declared again.
        if (found.usable() && !previous.usable()) {
            found = this.probe.declareQueues();
        }
        this.status = found;
        if (found.usable()) {
            this.usableAt = System.nanoTime();
            if (!previous.usable()) {
                LOGGER.info("RabbitMQ is available again");
            }
        } else if (previous.problem() != found.problem()) {
            LOGGER.error("RabbitMQ is unavailable: {}", found.explanation());
        }
    }

    private static void pause() {
        try {
            Thread.sleep(RETRY_EVERY);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new BrokerUnusableException("Interrupted while waiting for RabbitMQ");
        }
    }
}
