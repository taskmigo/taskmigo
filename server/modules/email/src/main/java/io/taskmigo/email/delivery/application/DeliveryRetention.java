package io.taskmigo.email.delivery.application;

import java.util.List;
import java.util.UUID;

/// Lets a feature record that points to a delivery let go of it before the delivery is removed or erased.
public interface DeliveryRetention {
    /// Takes the lock of the record, before any delivery is locked.
    void lock();

    void removing(List<UUID> deliveryIds);

    /// The User is being erased.
    void erasing(UUID userId);
}
