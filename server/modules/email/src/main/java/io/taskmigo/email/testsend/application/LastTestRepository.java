package io.taskmigo.email.testsend.application;

import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Points to the delivery of the last test. Its one row also serializes tests and configuration changes.
public interface LastTestRepository {
    Optional<UUID> find();

    Optional<UUID> lock();

    void set(@Nullable UUID deliveryId);
}
