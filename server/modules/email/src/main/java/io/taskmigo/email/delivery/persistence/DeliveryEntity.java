package io.taskmigo.email.delivery.persistence;

import io.taskmigo.email.EmailCategory;
import io.taskmigo.email.EmailState;
import io.taskmigo.email.delivery.domain.Delivery;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

@Entity
@Table(name = "email_deliveries")
@SuppressWarnings("NotNullFieldNotInitialized")
class DeliveryEntity {

    @Id
    UUID id;

    @Column(nullable = false, length = 64)
    String template;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    EmailCategory category;

    @Nullable
    @Column(name = "recipient_user_id")
    UUID recipientUserId;

    @Nullable
    @Column(name = "recipient_address", length = 254)
    String recipientAddress;

    @Nullable
    @Column(name = "requester_user_id")
    UUID requesterUserId;

    @Column(nullable = false, length = 10)
    String language;

    @Column(name = "not_after", nullable = false)
    Instant notAfter;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    EmailState state;

    @Nullable
    @Column(length = 64)
    String reason;

    @Column(nullable = false)
    int attempt;

    @Nullable
    @Column(name = "next_attempt_at")
    Instant nextAttemptAt;

    @Nullable
    @Column(name = "configuration_version")
    Long configurationVersion;

    @Nullable
    @Column(name = "sending_at")
    Instant sendingAt;

    @Nullable
    @Column(name = "finished_at")
    Instant finishedAt;

    @Column(name = "dead_lettered", nullable = false)
    boolean deadLettered;

    @Column(name = "publication_pending", nullable = false)
    boolean publicationPending;

    @Column(name = "republish_count", nullable = false)
    int republishCount;

    @Nullable
    @Column(name = "republish_after")
    Instant republishAfter;

    @Column(name = "sweep_failures", nullable = false)
    int sweepFailures;

    @Nullable
    @Column(name = "sweep_after")
    Instant sweepAfter;

    protected DeliveryEntity() {}

    static DeliveryEntity of(Delivery delivery) {
        DeliveryEntity entity = new DeliveryEntity();
        entity.copy(delivery.snapshot());
        return entity;
    }

    void copy(Delivery.Snapshot snapshot) {
        this.id = snapshot.id();
        this.template = snapshot.template();
        this.category = snapshot.category();
        this.recipientUserId = snapshot.recipientUserId();
        this.recipientAddress = snapshot.recipientAddress();
        this.requesterUserId = snapshot.requesterId();
        this.language = snapshot.language();
        this.notAfter = snapshot.notAfter();
        this.createdAt = snapshot.createdAt();
        this.state = snapshot.state();
        this.reason = snapshot.reason();
        this.attempt = snapshot.attempt();
        this.nextAttemptAt = snapshot.nextAttemptAt();
        this.configurationVersion = snapshot.configurationVersion();
        this.sendingAt = snapshot.sendingAt();
        this.finishedAt = snapshot.finishedAt();
        this.deadLettered = snapshot.deadLettered();
        this.publicationPending = snapshot.publicationPending();
        this.republishCount = snapshot.republishCount();
        this.republishAfter = snapshot.republishAfter();
        this.sweepFailures = snapshot.sweepFailures();
        this.sweepAfter = snapshot.sweepAfter();
    }

    Delivery toDomain() {
        return Delivery.restore(
            new Delivery.Snapshot(
                this.id,
                this.template,
                this.category,
                this.recipientUserId,
                this.recipientAddress,
                this.requesterUserId,
                this.language,
                this.notAfter,
                this.createdAt,
                this.state,
                this.reason,
                this.attempt,
                this.nextAttemptAt,
                this.configurationVersion,
                this.sendingAt,
                this.finishedAt,
                this.deadLettered,
                this.publicationPending,
                this.republishCount,
                this.republishAfter,
                this.sweepFailures,
                this.sweepAfter
            )
        );
    }
}
