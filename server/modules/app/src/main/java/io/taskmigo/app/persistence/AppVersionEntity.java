package io.taskmigo.app.persistence;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.util.UUID;

/// One version of an app. Its content never changes; a change is stored as another row.
@Entity
@Table(name = "app_versions")
@SuppressWarnings("NotNullFieldNotInitialized")
class AppVersionEntity {

    @Id
    UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "app_id", nullable = false)
    AppEntity app;

    @Column(nullable = false)
    String version;

    @Column(nullable = false, columnDefinition = "text")
    String manifest;

    @Column(nullable = false)
    boolean active;

    protected AppVersionEntity() {}

    AppVersionEntity(UUID id, AppEntity app, String version, String manifest, boolean active) {
        this.id = id;
        this.app = app;
        this.version = version;
        this.manifest = manifest;
        this.active = active;
    }
}
