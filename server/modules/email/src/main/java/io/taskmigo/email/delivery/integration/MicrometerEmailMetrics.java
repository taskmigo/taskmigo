package io.taskmigo.email.delivery.integration;

import io.micrometer.core.instrument.MeterRegistry;
import io.taskmigo.email.delivery.application.EmailMetrics;
import java.time.Duration;
import java.util.concurrent.atomic.AtomicLong;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/// Counts and logs failures. Reason codes are fixed words, so neither holds an address or a server reply.
public final class MicrometerEmailMetrics implements EmailMetrics {

    private static final Logger LOGGER = LoggerFactory.getLogger(MicrometerEmailMetrics.class);

    private final @Nullable MeterRegistry registry;
    private final AtomicLong oldestSeconds = new AtomicLong();

    public MicrometerEmailMetrics(@Nullable MeterRegistry registry) {
        this.registry = registry;
        if (registry != null) {
            registry.gauge("taskmigo.email.oldest-unfinished.seconds", this.oldestSeconds);
        }
    }

    @Override
    public void failed(String reason) {
        afterCommit(() -> {
            LOGGER.warn("Email delivery failed: {}", reason);
            this.count("taskmigo.email.failed", "reason", reason);
        });
    }

    @Override
    public void unknown() {
        afterCommit(() -> {
            LOGGER.warn("Email delivery ended unknown: the server may or may not have accepted it");
            this.count("taskmigo.email.unknown", "reason", "send_interrupted");
        });
    }

    @Override
    public void deadLettered() {
        LOGGER.warn("The broker gave up on an email message");
        this.count("taskmigo.email.dead-lettered", "reason", "processing_error");
    }

    @Override
    public void handlerFailed(String template) {
        this.count("taskmigo.email.handler.failed", "template", template);
    }

    @Override
    public void oldestUnfinished(Duration age) {
        this.oldestSeconds.set(age.toSeconds());
    }

    /// An outcome is counted once it is stored, so that work that is rolled back and tried again counts once.
    private static void afterCommit(Runnable count) {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            count.run();
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(
            new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    count.run();
                }
            }
        );
    }

    private void count(String name, String tag, String value) {
        MeterRegistry meters = this.registry;
        if (meters != null) {
            meters.counter(name, tag, value).increment();
        }
    }
}
