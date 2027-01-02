package io.taskmigo.identity.user.domain;

import io.taskmigo.identity.user.UserStatus;
import java.time.Instant;
import java.util.Collection;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Owns canonical User identity, profile, lifecycle, credential, and reserved-system invariants.
public final class User {

    private final UUID id;
    private @Nullable Username username;
    private @Nullable UserProfile profile;
    private UserStatus status;
    private @Nullable Instant retainedAt;
    private @Nullable Instant tombstonedAt;
    private UserCredential credential;
    private @Nullable UUID managingOrganizationId;

    private User(
        UUID id,
        @Nullable Username username,
        @Nullable UserProfile profile,
        UserStatus status,
        @Nullable Instant retainedAt,
        @Nullable Instant tombstonedAt,
        UserCredential credential
    ) {
        this.id = Objects.requireNonNull(id);
        this.username = username;
        this.profile = profile;
        this.status = Objects.requireNonNull(status);
        this.retainedAt = retainedAt;
        this.tombstonedAt = tombstonedAt;
        this.credential = Objects.requireNonNull(credential);
        switch (status) {
            case RETAINED -> {
                if (retainedAt == null) {
                    throw new IllegalArgumentException("RETAINED users must have retainedAt");
                }
                if (tombstonedAt != null) {
                    throw new IllegalArgumentException("Only TOMBSTONE users may have tombstonedAt");
                }
                if (username == null || profile == null) {
                    throw new IllegalArgumentException("Non-TOMBSTONE users require identity and profile data");
                }
            }
            case TOMBSTONE -> {
                if (tombstonedAt == null) {
                    throw new IllegalArgumentException("TOMBSTONE users must have tombstonedAt");
                }
                if (username != null || profile != null || credential.initialized()) {
                    throw new IllegalArgumentException(
                        "TOMBSTONE users cannot retain identity, profile, or credential data"
                    );
                }
            }
            default -> {
                if (retainedAt != null) {
                    throw new IllegalArgumentException("Only RETAINED or TOMBSTONE users may have retainedAt");
                }
                if (tombstonedAt != null) {
                    throw new IllegalArgumentException("Only TOMBSTONE users may have tombstonedAt");
                }
                if (username == null || profile == null) {
                    throw new IllegalArgumentException("Non-TOMBSTONE users require identity and profile data");
                }
            }
        }
    }

    /// Creates an ordinary runtime User, rejecting the reserved system username.
    public static User register(
        UUID id,
        @Nullable String username,
        @Nullable Collection<String> emails,
        @Nullable String firstName,
        @Nullable String lastName
    ) {
        Username normalizedUsername = Username.of(username);
        if (normalizedUsername.system()) {
            throw UserRuleViolation.reservedSystemUsername();
        }
        return new User(
            id,
            normalizedUsername,
            UserProfile.of(emails, firstName, lastName),
            UserStatus.ACTIVE,
            null,
            null,
            UserCredential.empty()
        );
    }

    /// Creates a managed User while enforcing the system User's initial-credential requirement.
    public static User managed(
        UUID id,
        @Nullable String username,
        @Nullable String initialPasswordHash,
        @Nullable Collection<String> emails,
        @Nullable String firstName,
        @Nullable String lastName
    ) {
        Username normalizedUsername = Username.of(username);
        UserProfile profile = UserProfile.of(emails, firstName, lastName);
        if (normalizedUsername.system() && (initialPasswordHash == null || initialPasswordHash.isBlank())) {
            throw UserRuleViolation.systemInitialPasswordRequired();
        }
        return new User(
            id,
            normalizedUsername,
            profile,
            UserStatus.ACTIVE,
            null,
            null,
            UserCredential.initial(initialPasswordHash)
        );
    }

    /// Reconstitutes persisted canonical User state without exposing persistence representation to application code.
    public static User restore(
        UUID id,
        String username,
        Set<String> emails,
        String firstName,
        String lastName,
        UserStatus status,
        @Nullable Instant retainedAt,
        @Nullable Instant tombstonedAt,
        @Nullable String passwordHash
    ) {
        return restoreWithCredential(
            id,
            username,
            emails,
            firstName,
            lastName,
            status,
            retainedAt,
            tombstonedAt,
            UserCredential.initial(passwordHash)
        );
    }

    /// Reconstitutes pre-retention persisted User state.
    public static User restore(
        UUID id,
        String username,
        Set<String> emails,
        String firstName,
        String lastName,
        UserStatus status,
        @Nullable String passwordHash
    ) {
        return restore(id, username, emails, firstName, lastName, status, null, null, passwordHash);
    }

    /// Restores which Organization is responsible for the account, for the persistence layer.
    public User restoreManagingOrganization(@Nullable UUID organizationId) {
        this.managingOrganizationId = organizationId;
        return this;
    }

    public @Nullable UUID managingOrganizationId() {
        return this.managingOrganizationId;
    }

    /// Makes an Organization responsible for the account, or returns it to the Instance with null.
    ///
    /// Who may do this, which access the account may have and which Organizations qualify belong to the calling use
    /// case.
    public boolean changeManagingOrganization(@Nullable UUID organizationId) {
        this.requireMutable();
        if (this.username().system()) {
            throw UserRuleViolation.systemUserManagementForbidden();
        }
        if (Objects.equals(this.managingOrganizationId, organizationId)) {
            return false;
        }
        this.managingOrganizationId = organizationId;
        return true;
    }

    /// Reconstitutes the full persisted credential, including the authentication fence.
    public static User restoreWithCredential(
        UUID id,
        String username,
        Set<String> emails,
        String firstName,
        String lastName,
        UserStatus status,
        @Nullable Instant retainedAt,
        @Nullable Instant tombstonedAt,
        UserCredential credential
    ) {
        return new User(
            id,
            Username.of(username),
            UserProfile.of(emails, firstName, lastName),
            status,
            retainedAt,
            tombstonedAt,
            credential
        );
    }

    public UUID id() {
        return this.id;
    }

    public Username username() {
        return Objects.requireNonNull(this.username, "TOMBSTONE user has no username");
    }

    public UserProfile profile() {
        return Objects.requireNonNull(this.profile, "TOMBSTONE user has no profile");
    }

    public UserStatus status() {
        return this.status;
    }

    public @Nullable Instant retainedAt() {
        return this.retainedAt;
    }

    public @Nullable Instant tombstonedAt() {
        return this.tombstonedAt;
    }

    public UserCredential credential() {
        return this.credential;
    }

    /// Returns whether this User can have Roles and Groups in an Organization or a Project.
    public boolean mayReceiveScopedGrants() {
        return this.status == UserStatus.ACTIVE && !this.username().system();
    }

    /// Reconstitutes a persisted tombstone without recreating identifying data.
    public static User restoreTombstone(UUID id, @Nullable Instant retainedAt, Instant tombstonedAt) {
        return new User(
            id,
            null,
            null,
            UserStatus.TOMBSTONE,
            retainedAt,
            Objects.requireNonNull(tombstonedAt),
            UserCredential.empty()
        );
    }

    /// Reconciles normalized profile state and reports whether canonical User state changed.
    public boolean reconcileProfile(
        @Nullable Collection<String> emails,
        @Nullable String firstName,
        @Nullable String lastName
    ) {
        this.requireMutable();
        UserProfile requested = UserProfile.of(emails, firstName, lastName);
        if (this.profile().equals(requested)) {
            return false;
        }
        this.profile = requested;
        return true;
    }

    /// Initializes a previously missing credential without overwriting any persisted hash.
    public boolean initializeCredential(@Nullable String initialPasswordHash) {
        this.requireMutable();
        UserCredential requested = this.credential.initializeIfMissing(initialPasswordHash);
        if (this.credential.equals(requested)) {
            return false;
        }
        this.credential = requested;
        return true;
    }

    /// Replaces the encoded password for an eligible human User, invalidating earlier authentication revisions.
    /// Authorization and password validation belong to the calling application use case.
    public void replaceCredential(String passwordHash, boolean changeRequired) {
        if (this.status != UserStatus.ACTIVE || this.username().system()) {
            throw new IllegalStateException("Only active non-system Users may replace credentials");
        }
        this.credential = this.credential.replace(passwordHash, changeRequired);
    }

    /// Moves an ordinary User into retained read-only state, preserving the first retention timestamp.
    public boolean retain(Instant retainedAt) {
        this.requireManagedDeletionAllowed();
        if (this.status == UserStatus.RETAINED || this.status == UserStatus.TOMBSTONE) {
            return false;
        }
        this.status = UserStatus.RETAINED;
        this.retainedAt = Objects.requireNonNull(retainedAt);
        return true;
    }

    /// Permanently removes identifying and credential data while preserving the stable User identifier.
    public boolean tombstone(Instant tombstonedAt) {
        this.requireManagedDeletionAllowed();
        if (this.status == UserStatus.TOMBSTONE) {
            return false;
        }
        this.username = null;
        this.profile = null;
        this.credential = UserCredential.empty();
        this.managingOrganizationId = null;
        this.status = UserStatus.TOMBSTONE;
        this.tombstonedAt = Objects.requireNonNull(tombstonedAt);
        return true;
    }

    /// Enforces that lifecycle/profile/access mutations cannot target a retained or tombstone User.
    public void requireMutable() {
        if (this.status == UserStatus.RETAINED || this.status == UserStatus.TOMBSTONE) {
            throw UserRuleViolation.retainedUserReadOnly();
        }
    }

    /// Enforces the managed-lifecycle restriction that the system User cannot be removed.
    public void requireManagedDeletionAllowed() {
        if (this.username != null && this.username.system()) {
            throw UserRuleViolation.systemUserDeletionForbidden();
        }
    }
}
