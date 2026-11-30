package io.taskmigo.migration.history;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/// Persists the single successfully installed product version.
@Entity
@Table(name = "installation_state")
class InstallationState {

    @Id
    int id = 1;

    @Column(name = "installed_version", nullable = false, length = 100)
    String installedVersion = "";

    @Column(name = "installed_at", nullable = false)
    Instant installedAt = Instant.EPOCH;

    @Column(name = "updated_at", nullable = false)
    Instant updatedAt = Instant.EPOCH;

    protected InstallationState() {}

    InstallationState(ProductVersion version) {
        this.installedVersion = version.value();
        this.installedAt = Instant.now();
        this.updatedAt = this.installedAt;
    }

    ProductVersion version() {
        return ProductVersion.parse(this.installedVersion);
    }

    void updateVersion(ProductVersion version) {
        if (!this.installedVersion.equals(version.value())) {
            this.installedVersion = version.value();
            this.updatedAt = Instant.now();
        }
    }
}
