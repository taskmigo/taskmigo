package io.taskmigo.app.persistence;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "apps")
@SuppressWarnings("NotNullFieldNotInitialized")
class AppEntity {

    @Id
    String id;

    @Column(name = "built_in", nullable = false)
    boolean builtIn;

    protected AppEntity() {}

    AppEntity(String id, boolean builtIn) {
        this.id = id;
        this.builtIn = builtIn;
    }
}
