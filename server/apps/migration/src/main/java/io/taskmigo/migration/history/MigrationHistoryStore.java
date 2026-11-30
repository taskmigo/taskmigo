package io.taskmigo.migration.history;

import jakarta.persistence.EntityManager;
import org.springframework.stereotype.Repository;

/// Records data migration completion within the caller's transaction.
@Repository
public class MigrationHistoryStore {

    private final EntityManager entities;
    private final MigrationHistoryRepository entries;

    MigrationHistoryStore(EntityManager entities, MigrationHistoryRepository entries) {
        this.entities = entities;
        this.entries = entries;
    }

    public boolean contains(String id) {
        return this.entries.existsById(id);
    }

    public void recordApplied(String id) {
        this.record(id, "APPLIED");
    }

    public void recordBaseline(String id) {
        this.record(id, "BASELINED");
    }

    private void record(String id, String outcome) {
        this.entities.persist(new MigrationHistoryEntry(id, outcome));
    }
}
