package io.taskmigo.migration.history;

import jakarta.persistence.EntityManager;
import java.util.Optional;
import org.springframework.stereotype.Repository;

/// Owns the installed version; reads and writes participate in the migration transaction.
@Repository
public class InstallationStateStore {

    private static final int INSTALLATION_ID = 1;

    private final EntityManager entities;
    private final InstallationStateRepository states;

    InstallationStateStore(EntityManager entities, InstallationStateRepository states) {
        this.entities = entities;
        this.states = states;
    }

    public Optional<ProductVersion> installedVersion() {
        return this.states.findById(INSTALLATION_ID).map(InstallationState::version);
    }

    public void record(ProductVersion version) {
        var state = this.states.findById(INSTALLATION_ID);
        if (state.isPresent()) {
            state.orElseThrow().updateVersion(version);
        } else {
            this.entities.persist(new InstallationState(version));
        }
    }
}
