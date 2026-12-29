package io.taskmigo.organization.persistence;

import io.taskmigo.organization.domain.Organization;
import io.taskmigo.organization.domain.OrganizationKey;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

@Entity
@Table(name = "organizations")
@SuppressWarnings("NotNullFieldNotInitialized")
class OrganizationEntity {

    @Id
    UUID id;

    @Column(name = "organization_key", nullable = false, unique = true, updatable = false, length = 100)
    String key;

    @Column(nullable = false, columnDefinition = "text")
    String name;

    @Nullable
    @Column(name = "parent_id")
    UUID parentId;

    @Column(name = "created_at", nullable = false, updatable = false)
    Instant createdAt;

    @Nullable
    @Column(name = "archived_at")
    Instant archivedAt;

    protected OrganizationEntity() {}

    OrganizationEntity(Organization organization) {
        this.id = organization.id();
        this.key = organization.key().value();
        this.name = organization.name();
        this.parentId = organization.parentId();
        this.createdAt = organization.createdAt();
        this.archivedAt = organization.archivedAt();
    }

    void update(Organization organization) {
        if (!this.id.equals(organization.id()) || !this.key.equals(organization.key().value())) {
            throw new IllegalArgumentException("Organization identity cannot change");
        }
        this.name = organization.name();
        this.parentId = organization.parentId();
        this.archivedAt = organization.archivedAt();
    }

    Organization toDomain() {
        return new Organization(
            this.id,
            OrganizationKey.of(this.key),
            this.name,
            this.parentId,
            this.createdAt,
            this.archivedAt
        );
    }
}
