package io.taskmigo.migration.history;

import jakarta.persistence.EntityManager;
import org.springframework.stereotype.Repository;

/// Records installation and data migration completion within the caller's transaction.
@Repository
public class MigrationHistoryStore {

    private static final String INSTALLATION_ID = "installation";

    private final EntityManager entities;
    private final MigrationHistoryRepository entries;

    MigrationHistoryStore(EntityManager entities, MigrationHistoryRepository entries) {
        this.entities = entities;
        this.entries = entries;
    }

    public boolean isInstalled() {
        return this.contains(INSTALLATION_ID);
    }

    public void recordInstallationIfNeeded() {
        if (!this.isInstalled()) {
            this.record(INSTALLATION_ID, "INSTALLED");
        }
    }

    boolean hasHistory() {
        return this.entries.count() > 0;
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
