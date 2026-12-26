package io.taskmigo.organization.persistence;

import io.taskmigo.organization.domain.Organization;
import io.taskmigo.organization.domain.OrganizationKey;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "organizations")
@SuppressWarnings("NotNullFieldNotInitialized")
class OrganizationEntity {

    @Id
    UUID id;

    @Column(name = "organization_key", nullable = false, unique = true, length = 100)
    String key;

    @Column(nullable = false, length = 200)
    String name;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    protected OrganizationEntity() {}

    OrganizationEntity(Organization organization) {
        this.id = organization.id();
        this.key = organization.key().value();
        this.name = organization.name();
        this.createdAt = organization.createdAt();
    }

    Organization toDomain() {
        return new Organization(this.id, OrganizationKey.of(this.key), this.name, this.createdAt);
    }
}
