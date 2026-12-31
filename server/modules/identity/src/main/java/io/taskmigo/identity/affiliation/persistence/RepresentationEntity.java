package io.taskmigo.identity.affiliation.persistence;

import io.taskmigo.identity.affiliation.domain.AffiliationPeriod;
import io.taskmigo.identity.affiliation.domain.Representation;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Stores one representation.
@Entity
@Table(name = "project_representations")
@SuppressWarnings("NotNullFieldNotInitialized")
class RepresentationEntity {

    @Id
    UUID id;

    @Column(name = "membership_id", nullable = false, updatable = false)
    UUID membershipId;

    @Column(name = "project_id", nullable = false, updatable = false)
    UUID projectId;

    @Column(name = "user_id", nullable = false, updatable = false)
    UUID userId;

    @Column(name = "organization_id", nullable = false, updatable = false)
    UUID organizationId;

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

    protected RepresentationEntity() {}

    RepresentationEntity(Representation representation, Instant createdAt) {
        this.id = representation.id();
        this.membershipId = representation.membershipId();
        this.projectId = representation.projectId();
        this.userId = representation.userId();
        this.organizationId = representation.organizationId();
        this.createdAt = createdAt;
        this.during(representation.period());
    }

    final void during(AffiliationPeriod period) {
        this.startDate = period.start();
        this.endDate = period.end();
    }

    Representation toDomain() {
        return new Representation(
            this.id,
            this.membershipId,
            this.projectId,
            this.userId,
            this.organizationId,
            new AffiliationPeriod(this.startDate, this.endDate),
            this.version == null ? 0 : this.version
        );
    }
}
