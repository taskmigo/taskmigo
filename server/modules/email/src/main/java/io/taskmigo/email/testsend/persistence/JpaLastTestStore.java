package io.taskmigo.email.testsend.persistence;

import io.taskmigo.email.testsend.application.LastTestRepository;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Repository;

@Repository
class JpaLastTestStore implements LastTestRepository {

    private final JpaLastTestRepository rows;

    JpaLastTestStore(JpaLastTestRepository rows) {
        this.rows = rows;
    }

    @Override
    public Optional<UUID> find() {
        return this.rows.findById(LastTestEntity.INSTANCE_ID).map(row -> row.deliveryId);
    }

    @Override
    public Optional<UUID> lock() {
        return this.rows.findFirstById(LastTestEntity.INSTANCE_ID).map(row -> row.deliveryId);
    }

    @Override
    public void set(@Nullable UUID deliveryId) {
        this.rows.findById(LastTestEntity.INSTANCE_ID).ifPresent(row -> row.deliveryId = deliveryId);
    }
}
