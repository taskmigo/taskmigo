package io.taskmigo.authorization.accessscope.persistence;

import io.taskmigo.authorization.core.AccessScope;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

@Entity
@Table(name = "access_scopes")
@SuppressWarnings("NotNullFieldNotInitialized")
class AccessScopeEntity {

    @Id
    UUID id;

    @Enumerated(EnumType.STRING)
    @Column(name = "scope_type", nullable = false, updatable = false, length = 16)
    AccessScope.Type type;

    @Column(name = "organization_id", updatable = false)
    @Nullable
    UUID organizationId;

    @Column(name = "project_id", updatable = false)
    @Nullable
    UUID projectId;

    protected AccessScopeEntity() {}

    AccessScopeEntity(AccessScope accessScope, UUID organizationId, @Nullable UUID projectId) {
        this.id = accessScope.id();
        this.type = accessScope.type();
        this.organizationId = organizationId;
        this.projectId = projectId;
    }

    AccessScope accessScope() {
        return new AccessScope(this.type, this.id);
    }
}
