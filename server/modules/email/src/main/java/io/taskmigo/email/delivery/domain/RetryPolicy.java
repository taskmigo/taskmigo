package io.taskmigo.email.delivery.domain;

import java.time.Duration;
import java.util.List;

/// The waits between the attempts of a delivery. One policy serves every message.
///
/// @param delays the wait after each failed attempt; there is one attempt more than there are delays
public record RetryPolicy(List<Duration> delays) {
    public static final RetryPolicy STANDARD = new RetryPolicy(
        List.of(Duration.ofMinutes(1), Duration.ofMinutes(5), Duration.ofMinutes(30), Duration.ofHours(2))
    );

    public RetryPolicy {
        delays = List.copyOf(delays);
        if (delays.isEmpty() || delays.stream().anyMatch(delay -> !delay.isPositive())) {
            throw new IllegalArgumentException("A retry policy needs positive delays");
        }
    }

    public int maxAttempts() {
        return this.delays.size() + 1;
    }

    /// The wait before the attempt that follows the given one.
    public Duration delayAfter(int attempt) {
        return this.delays.get(attempt - 1);
    }
}
