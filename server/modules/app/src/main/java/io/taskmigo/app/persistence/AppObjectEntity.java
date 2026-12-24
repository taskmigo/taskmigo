package io.taskmigo.app.persistence;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.util.UUID;

/// A code of an app version, stored in its own row so that Object Statements filter it in SQL.
@Entity
@Table(name = "app_objects")
@SuppressWarnings("NotNullFieldNotInitialized")
class AppObjectEntity {

    @Id
    UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "app_version_id", nullable = false)
    AppVersionEntity appVersion;

    @Column(nullable = false)
    String code;

    @Column(nullable = false)
    int position;

    protected AppObjectEntity() {}

    AppObjectEntity(UUID id, AppVersionEntity appVersion, String code, int position) {
        this.id = id;
        this.appVersion = appVersion;
        this.code = code;
        this.position = position;
    }
}
