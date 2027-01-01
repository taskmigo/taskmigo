package io.taskmigo.email.delivery.application;

import io.taskmigo.email.delivery.application.api.EmailMaintenanceService;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/// Gives each delivery its own transaction, so that one that fails holds back no other.
public final class DefaultEmailMaintenanceService implements EmailMaintenanceService {

    private static final Logger LOGGER = LoggerFactory.getLogger(DefaultEmailMaintenanceService.class);
    private static final int BATCH = 500;

    private final DeliveryTransitions transitions;
    private final DeliveryCleanup cleanup;
    private final EmailPublications publications;
    private final EmailMetrics metrics;

    public DefaultEmailMaintenanceService(
        DeliveryTransitions transitions,
        DeliveryCleanup cleanup,
        EmailPublications publications,
        EmailMetrics metrics
    ) {
        this.transitions = transitions;
        this.cleanup = cleanup;
        this.publications = publications;
        this.metrics = metrics;
    }

    @Override
    public void sweep() {
        this.publications.resubmitIncomplete();
        this.metrics.oldestUnfinished(this.transitions.oldestUnfinishedAge());
        for (UUID id : this.transitions.sweepCandidates(BATCH)) {
            try {
                this.transitions.sweep(id);
            } catch (RuntimeException exception) {
                // The message of the failure can quote what a handler read, so only its type is logged.
                LOGGER.error("Sweeping email delivery {} failed with {}", id, exception.getClass().getName());
                this.transitions.backOffSweep(id);
            }
        }
    }

    @Override
    public void removeFinished() {
        while (this.cleanup.removeFinishedBatch()) {
            LOGGER.debug("Removed a batch of finished email");
        }
    }
}
