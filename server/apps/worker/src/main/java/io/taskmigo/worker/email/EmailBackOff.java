package io.taskmigo.worker.email;

import java.time.Duration;
import java.util.concurrent.atomic.AtomicInteger;

/// Waits while the database or another dependency is unreachable: one second, doubling to a minute.
final class EmailBackOff {

    private static final Duration MAXIMUM = Duration.ofSeconds(60);

    private final AtomicInteger failures = new AtomicInteger();

    void await() {
        int previous = this.failures.getAndIncrement();
        Duration wait = Duration.ofSeconds(1L << Math.min(previous, 6));
        try {
            Thread.sleep(wait.compareTo(MAXIMUM) > 0 ? MAXIMUM : wait);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
        }
    }

    void reset() {
        this.failures.set(0);
    }
}
