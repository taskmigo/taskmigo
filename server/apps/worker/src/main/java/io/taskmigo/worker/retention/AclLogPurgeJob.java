package io.taskmigo.worker.retention;

import io.taskmigo.authorization.log.application.api.AclLogRetention;
import java.time.Clock;
import java.time.Duration;
import java.util.concurrent.TimeUnit;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/// Deletes ACL log entries that are older than the configured retention.
@Component
public final class AclLogPurgeJob {

    private final AclLogRetention log;
    private final Clock clock;
    private final Duration retention;

    public AclLogPurgeJob(
        AclLogRetention log,
        Clock clock,
        @Value("${taskmigo.acl-log.retention}") Duration retention
    ) {
        if (retention.isNegative() || retention.isZero()) {
            throw new IllegalArgumentException("taskmigo.acl-log.retention must be positive");
        }
        this.log = log;
        this.clock = clock;
        this.retention = retention;
    }

    @Scheduled(fixedDelay = 1, timeUnit = TimeUnit.HOURS)
    void purge() {
        this.log.deleteBefore(this.clock.instant().minus(this.retention));
    }
}
