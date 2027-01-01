package io.taskmigo.email.delivery.application;

import io.taskmigo.email.EmailReasons;
import io.taskmigo.email.EmailState;
import io.taskmigo.email.delivery.domain.Delivery;
import java.time.Clock;
import java.time.Duration;
import java.util.List;
import java.util.UUID;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/// Removes what has to be forgotten: old deliveries, and the addresses of an erased User.
@Transactional
public class DeliveryCleanup {

    static final Duration RETENTION = Duration.ofDays(90);
    private static final int BATCH = 500;

    private final DeliveryRepository deliveries;
    private final DeliveryJournal journal;
    private final List<DeliveryRetention> retentions;
    private final Clock clock;

    public DeliveryCleanup(
        DeliveryRepository deliveries,
        DeliveryJournal journal,
        List<DeliveryRetention> retentions,
        Clock clock
    ) {
        this.deliveries = deliveries;
        this.journal = journal;
        this.retentions = List.copyOf(retentions);
        this.clock = clock;
    }

    /// Removes one batch of finished deliveries.
    ///
    /// @return whether more may be left
    public boolean removeFinishedBatch() {
        this.retentions.forEach(DeliveryRetention::lock);
        List<UUID> old = this.deliveries.findIdsFinishedBefore(this.clock.instant().minus(RETENTION), BATCH);
        if (old.isEmpty()) {
            return false;
        }
        this.retentions.forEach(retention -> retention.removing(old));
        this.deliveries.delete(old);
        return old.size() == BATCH;
    }

    /// Cancels the waiting mail of an erased User and removes the addresses of all of it, inside the erasure.
    ///
    /// No handler is called: a feature cancels its own state. A send already under way cannot be recalled.
    @Transactional(propagation = Propagation.MANDATORY)
    public void erase(UUID userId) {
        this.retentions.forEach(DeliveryRetention::lock);
        for (UUID id : this.deliveries.findIdsOfUser(userId)) {
            this.deliveries.findForUpdate(id).ifPresent(this::erase);
        }
        this.retentions.forEach(retention -> retention.erasing(userId));
    }

    private void erase(Delivery delivery) {
        delivery.eraseAddress();
        EmailState before = delivery.state();
        if (before.isFinal() || before == EmailState.SENDING) {
            this.deliveries.save(delivery);
        } else {
            delivery.cancel(EmailReasons.ACCOUNT_ERASED, this.clock.instant());
            this.journal.record(delivery, before);
        }
    }
}
