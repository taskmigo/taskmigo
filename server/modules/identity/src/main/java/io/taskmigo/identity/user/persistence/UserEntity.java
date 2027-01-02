package io.taskmigo.identity.user.persistence;

import io.taskmigo.identity.user.UserStatus;
import io.taskmigo.identity.user.domain.User;
import io.taskmigo.identity.user.domain.UserCredential;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.HashSet;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import org.hibernate.annotations.BatchSize;
import org.jspecify.annotations.Nullable;

@Entity
@Table(name = "users")
@SuppressWarnings("NotNullFieldNotInitialized")
public class UserEntity {

    @Id
    UUID id;

    @Nullable
    @Column(length = 100)
    String username;

    @Nullable
    @Column(name = "first_name", length = 100)
    String firstName;

    @Nullable
    @Column(name = "last_name", length = 100)
    String lastName;

    @ElementCollection
    @BatchSize(size = 100)
    @CollectionTable(name = "user_emails", joinColumns = @JoinColumn(name = "user_id"))
    @Column(name = "normalized_email", nullable = false, length = 320)
    Set<String> emails = new HashSet<>();

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    UserStatus status;

    @Nullable
    @Column(name = "retained_at")
    Instant retainedAt;

    @Nullable
    @Column(name = "tombstoned_at")
    Instant tombstonedAt;

    @Nullable
    @Column(name = "password_hash")
    String passwordHash;

    @Column(name = "password_change_required", nullable = false)
    boolean passwordChangeRequired;

    @Column(name = "credential_revision", nullable = false)
    long credentialRevision;

    @Nullable
    @Column(name = "managing_organization_id")
    UUID managingOrganizationId;

    protected UserEntity() {}

    private UserEntity(
        UUID id,
        @Nullable String username,
        Set<String> emails,
        @Nullable String firstName,
        @Nullable String lastName,
        UserStatus status,
        @Nullable Instant retainedAt,
        @Nullable Instant tombstonedAt,
        UserCredential credential
    ) {
        this.id = id;
        this.username = username;
        this.emails.addAll(emails);
        this.firstName = firstName;
        this.lastName = lastName;
        this.status = status;
        this.retainedAt = retainedAt;
        this.tombstonedAt = tombstonedAt;
        this.passwordHash = credential.passwordHash();
        this.passwordChangeRequired = credential.changeRequired();
        this.credentialRevision = credential.revision();
    }

    static UserEntity from(User user) {
        var entity = new UserEntity(
            user.id(),
            user.status() == UserStatus.TOMBSTONE ? null : user.username().value(),
            user.status() == UserStatus.TOMBSTONE ? Set.of() : user.profile().emails(),
            user.status() == UserStatus.TOMBSTONE ? null : user.profile().firstName(),
            user.status() == UserStatus.TOMBSTONE ? null : user.profile().lastName(),
            user.status(),
            user.retainedAt(),
            user.tombstonedAt(),
            user.credential()
        );
        entity.managingOrganizationId = user.managingOrganizationId();
        return entity;
    }

    User toDomain() {
        if (this.status == UserStatus.TOMBSTONE) {
            return User.restoreTombstone(this.id, this.retainedAt, Objects.requireNonNull(this.tombstonedAt));
        }
        User user = User.restoreWithCredential(
            this.id,
            Objects.requireNonNull(this.username),
            Set.copyOf(this.emails),
            Objects.requireNonNull(this.firstName),
            Objects.requireNonNull(this.lastName),
            this.status,
            this.retainedAt,
            this.tombstonedAt,
            new UserCredential(this.passwordHash, this.passwordChangeRequired, this.credentialRevision)
        );
        return user.restoreManagingOrganization(this.managingOrganizationId);
    }

    UUID id() {
        return this.id;
    }

    @Nullable
    String username() {
        return this.username;
    }

    @Nullable
    String firstName() {
        return this.firstName;
    }

    @Nullable
    String lastName() {
        return this.lastName;
    }

    Set<String> emails() {
        return Set.copyOf(this.emails);
    }

    UserStatus status() {
        return this.status;
    }

    @Nullable
    UUID managingOrganizationId() {
        return this.managingOrganizationId;
    }

    @Nullable
    Instant retainedAt() {
        return this.retainedAt;
    }

    @Nullable
    Instant tombstonedAt() {
        return this.tombstonedAt;
    }

    boolean passwordChangeRequired() {
        return this.passwordChangeRequired;
    }

    long credentialRevision() {
        return this.credentialRevision;
    }

    @Nullable
    String passwordHash() {
        return this.passwordHash;
    }
}
