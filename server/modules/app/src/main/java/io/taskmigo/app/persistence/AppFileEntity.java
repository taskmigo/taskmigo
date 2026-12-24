package io.taskmigo.app.persistence;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.util.UUID;

/// A file of an app version, such as a page or the texts of a language.
@Entity
@Table(name = "app_files")
@SuppressWarnings("NotNullFieldNotInitialized")
class AppFileEntity {

    @Id
    UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "app_version_id", nullable = false)
    AppVersionEntity appVersion;

    @Column(nullable = false)
    String path;

    @Column(nullable = false, columnDefinition = "text")
    String content;

    protected AppFileEntity() {}

    AppFileEntity(UUID id, AppVersionEntity appVersion, String path, String content) {
        this.id = id;
        this.appVersion = appVersion;
        this.path = path;
        this.content = content;
    }
}
