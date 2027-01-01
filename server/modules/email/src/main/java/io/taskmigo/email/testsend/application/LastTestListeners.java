package io.taskmigo.email.testsend.application;

import io.taskmigo.email.EmailReasons;
import io.taskmigo.email.delivery.application.DeliveryRepository;
import io.taskmigo.email.delivery.application.DeliveryRetention;
import io.taskmigo.email.delivery.application.api.EmailDeliveryService;
import io.taskmigo.email.delivery.domain.Delivery;
import io.taskmigo.email.server.application.MailServerChangeListener;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

/// Keeps the last test consistent with changes of the mail server and with what is removed.
public final class LastTestListeners implements MailServerChangeListener, DeliveryRetention {

    private final LastTestRepository lastTests;
    private final DeliveryRepository deliveries;
    private final EmailDeliveryService delivery;

    public LastTestListeners(
        LastTestRepository lastTests,
        DeliveryRepository deliveries,
        EmailDeliveryService delivery
    ) {
        this.lastTests = lastTests;
        this.deliveries = deliveries;
        this.delivery = delivery;
    }

    @Override
    public void beforeChange() {
        this.lastTests.lock();
    }

    /// A test that still waits was asked for the earlier mail server. One that is being sent finishes.
    @Override
    public void changed() {
        this.lastTests.find().ifPresent(id -> this.delivery.cancel(id, EmailReasons.CONFIGURATION_CHANGED));
    }

    @Override
    public void lock() {
        this.lastTests.lock();
    }

    @Override
    public void removing(List<UUID> deliveryIds) {
        if (this.lastTests.find().filter(deliveryIds::contains).isPresent()) {
            this.lastTests.set(null);
        }
    }

    @Override
    public void erasing(UUID userId) {
        Optional<Delivery> last = this.lastTests.find().flatMap(this.deliveries::find);
        if (last.filter(found -> Objects.equals(found.requesterId(), userId)).isPresent()) {
            this.lastTests.set(null);
        }
    }
}
