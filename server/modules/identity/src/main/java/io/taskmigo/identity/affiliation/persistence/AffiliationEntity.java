package io.taskmigo.identity.affiliation.persistence;

import io.taskmigo.identity.affiliation.AffiliationType;
import io.taskmigo.identity.affiliation.domain.Affiliation;
import io.taskmigo.identity.affiliation.domain.AffiliationPeriod;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Stores one membership or engagement.
@Entity
@Table(name = "organization_affiliations")
@SuppressWarnings("NotNullFieldNotInitialized")
class AffiliationEntity {

    @Id
    UUID id;

    @Column(name = "organization_id", nullable = false, updatable = false)
    UUID organizationId;

    @Nullable
    @Column(name = "project_id", updatable = false)
    UUID projectId;

    @Column(name = "user_id", nullable = false, updatable = false)
    UUID userId;

    @Enumerated(EnumType.STRING)
    @Column(name = "affiliation_type", nullable = false, updatable = false, length = 16)
    AffiliationType type;

    @Column(name = "start_date", nullable = false)
    LocalDate startDate;

    @Nullable
    @Column(name = "end_date")
    LocalDate endDate;

    @Column(name = "created_at", nullable = false, updatable = false)
    Instant createdAt;

    @Version
    @Column(nullable = false)
    @Nullable
    Long version;

    protected AffiliationEntity() {}

    AffiliationEntity(Affiliation affiliation, Instant createdAt) {
        this.id = affiliation.id();
        this.organizationId = affiliation.organizationId();
        this.projectId = affiliation.projectId();
        this.userId = affiliation.userId();
        this.type = affiliation.type();
        this.createdAt = createdAt;
        this.during(affiliation.period());
    }

    final void during(AffiliationPeriod period) {
        this.startDate = period.start();
        this.endDate = period.end();
    }

    Affiliation toDomain() {
        return new Affiliation(
            this.id,
            this.organizationId,
            this.projectId,
            this.userId,
            this.type,
            new AffiliationPeriod(this.startDate, this.endDate),
            this.version == null ? 0 : this.version
        );
    }
}
