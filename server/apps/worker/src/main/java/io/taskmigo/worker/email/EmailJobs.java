package io.taskmigo.worker.email;

import io.taskmigo.email.delivery.application.api.EmailMaintenanceService;
import java.util.concurrent.TimeUnit;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/// The sweeper of email and the removal of finished deliveries. Both are safe on every replica.
@Component
class EmailJobs {

    private final EmailMaintenanceService maintenance;

    EmailJobs(EmailMaintenanceService maintenance) {
        this.maintenance = maintenance;
    }

    @Scheduled(fixedDelayString = "${taskmigo.email.sweep-interval:60s}")
    void sweep() {
        this.maintenance.sweep();
    }

    @Scheduled(fixedDelay = 1, timeUnit = TimeUnit.HOURS)
    void removeFinished() {
        this.maintenance.removeFinished();
    }
}
