package io.taskmigo.email.delivery.application;

import io.taskmigo.email.EmailState;
import io.taskmigo.email.delivery.application.api.EmailDeliveryService;
import io.taskmigo.email.delivery.application.api.EmailRequest;
import io.taskmigo.email.delivery.domain.Delivery;
import java.time.Clock;
import java.util.UUID;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/// Stores requests and cancellations inside the transaction of the change that causes them.
@Transactional(propagation = Propagation.MANDATORY)
public class DefaultEmailDeliveryService implements EmailDeliveryService {

    private final DeliveryRepository deliveries;
    private final DeliveryJournal journal;
    private final EmailPublications publications;
    private final Clock clock;

    public DefaultEmailDeliveryService(
        DeliveryRepository deliveries,
        DeliveryJournal journal,
        EmailPublications publications,
        Clock clock
    ) {
        this.deliveries = deliveries;
        this.journal = journal;
        this.publications = publications;
        this.clock = clock;
    }

    @Transactional(propagation = Propagation.SUPPORTS)
    @Override
    public boolean available() {
        return this.publications.available();
    }

    @Override
    public UUID request(EmailRequest request) {
        this.journal.handler(request.template());
        Delivery delivery = Delivery.request(
            UUID.randomUUID(),
            request.template(),
            request.category(),
            request.recipientUserId(),
            request.recipientAddress(),
            request.requesterId(),
            request.language(),
            request.notAfter(),
            request.configurationVersion(),
            this.clock.instant()
        );
        this.journal.requested(delivery);
        return delivery.id();
    }

    @Override
    public void cancel(UUID deliveryId, String reason) {
        this.deliveries
            .findForUpdate(deliveryId)
            .filter(delivery -> !delivery.state().isFinal() && delivery.state() != EmailState.SENDING)
            .ifPresent(delivery -> {
                EmailState before = delivery.state();
                delivery.cancel(reason, this.clock.instant());
                this.journal.outcome(this.journal.handler(delivery.template()), delivery, before);
            });
    }
}
