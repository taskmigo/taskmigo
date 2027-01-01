package io.taskmigo.email.delivery.application;

import java.time.Duration;

/// Counts what an operator has to notice.
public interface EmailMetrics {
    void failed(String reason);

    void unknown();

    void deadLettered();

    void handlerFailed(String template);

    /// How long the oldest unfinished delivery has been waiting, or zero when none is.
    void oldestUnfinished(Duration age);
}
