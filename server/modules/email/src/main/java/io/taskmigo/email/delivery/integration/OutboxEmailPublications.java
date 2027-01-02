package io.taskmigo.email.delivery.integration;

import io.taskmigo.email.delivery.application.EmailPublications;
import java.time.Duration;
import java.util.UUID;
import java.util.function.Supplier;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.modulith.events.FailedEventPublications;
import org.springframework.modulith.events.ResubmissionOptions;

/// Records publications with the transaction, so that they commit together with the change that needs them.
public final class OutboxEmailPublications implements EmailPublications {

    private static final Duration UNCONFIRMED = Duration.ofMinutes(1);

    private final ApplicationEventPublisher events;
    private final Supplier<FailedEventPublications> failed;

    public OutboxEmailPublications(ApplicationEventPublisher events, Supplier<FailedEventPublications> failed) {
        this.events = events;
        this.failed = failed;
    }

    @Override
    public void publish(UUID deliveryId, int attempt, int retryStep) {
        this.events.publishEvent(new EmailPublicationRequested(deliveryId, attempt, retryStep));
    }

    @Override
    public void resubmitIncomplete() {
        this.failed.get().resubmit(ResubmissionOptions.defaults().withMinAge(UNCONFIRMED));
    }
}
