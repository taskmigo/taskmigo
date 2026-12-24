package io.taskmigo.authorization.log.persistence;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import java.time.Instant;
import java.util.UUID;
import org.springframework.data.domain.Persistable;

/// Keeps the Roles, Groups and Statements that a user held, once for all requests with the same access.
@Entity
@Table(name = "acl_log_access")
class AclLogAccessEntity implements Persistable<UUID> {

    @Id
    @Column(name = "id", nullable = false)
    UUID id;

    @Column(name = "content_json", nullable = false, columnDefinition = "text")
    String contentJson;

    @Column(name = "last_used_at", nullable = false)
    Instant lastUsedAt;

    /// An assigned identifier alone would make Spring Data look for the row before inserting it.
    @Transient
    private boolean created;

    protected AclLogAccessEntity() {
        this.id = new UUID(0, 0);
        this.contentJson = "";
        this.lastUsedAt = Instant.EPOCH;
    }

    AclLogAccessEntity(UUID id, String contentJson, Instant lastUsedAt) {
        this.id = id;
        this.contentJson = contentJson;
        this.lastUsedAt = lastUsedAt;
        this.created = true;
    }

    @Override
    public UUID getId() {
        return this.id;
    }

    @Override
    public boolean isNew() {
        return this.created;
    }
}
