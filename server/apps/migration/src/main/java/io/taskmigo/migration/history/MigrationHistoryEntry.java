package io.taskmigo.migration.history;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "migration_history")
@SuppressWarnings("NotNullFieldNotInitialized")
class MigrationHistoryEntry {

    @Id
    @Column(name = "migration_id", length = 100)
    String id;

    @Column(name = "outcome", nullable = false, length = 16)
    String outcome;

    @Column(name = "recorded_at", nullable = false)
    Instant recordedAt;

    protected MigrationHistoryEntry() {}

    MigrationHistoryEntry(String id, String outcome) {
        this.id = id;
        this.outcome = outcome;
        this.recordedAt = Instant.now();
    }
}
