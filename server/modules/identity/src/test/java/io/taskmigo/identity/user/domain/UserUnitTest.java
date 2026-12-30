package io.taskmigo.identity.user.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.taskmigo.identity.user.UserStatus;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("feature/people")
class UserUnitTest {

    /**
     * Verifies canonical runtime User normalization.
     *
     * Given: padded username/name input and duplicate emails that differ only by case.
     * Expect: the aggregate stores trimmed identity/profile values, one lowercase email, ACTIVE status, and no credential.
     */
    @Test
    @DisplayName("normalizes runtime user state")
    void shouldNormalizeRuntimeUserWhenCreated() {
        // Arrange
        UUID id = UUID.randomUUID();

        // Act
        User user = User.register(
            id,
            "  alice  ",
            List.of("Alice@EXAMPLE.COM", " alice@example.com "),
            "  Alice ",
            " User  "
        );

        // Assert
        assertThat(user.id()).isEqualTo(id);
        assertThat(user.username().value()).isEqualTo("alice");
        assertThat(user.profile().firstName()).isEqualTo("Alice");
        assertThat(user.profile().lastName()).isEqualTo("User");
        assertThat(user.profile().emails()).containsExactly("alice@example.com");
        assertThat(user.profile().displayName()).isEqualTo("Alice User");
        assertThat(user.status()).isEqualTo(UserStatus.ACTIVE);
        assertThat(user.credential().initialized()).isFalse();
    }

    /**
     * Verifies the reserved system-username runtime invariant.
     *
     * Given: ordinary runtime creation with username system.
     * Expect: creation fails with the reserved-system rule.
     */
    @Test
    @DisplayName("rejects the system username for runtime registration")
    void shouldRejectSystemUsernameWhenRuntimeUserIsCreated() {
        // Act + Assert
        assertThatThrownBy(() ->
            User.register(UUID.randomUUID(), " system ", Set.of(), "System", "User")
        ).isInstanceOfSatisfying(UserRuleViolation.class, exception ->
            assertThat(exception.reason()).isEqualTo(UserRuleViolation.Reason.RESERVED_SYSTEM_USERNAME)
        );
    }

    /**
     * Verifies the system User's managed initial-credential invariant.
     *
     * Given: managed creation for the system username without a usable initial hash.
     * Expect: creation fails with the system-initial-password rule.
     */
    @Test
    @DisplayName("requires an initial credential for a new managed system user")
    void shouldRequireInitialCredentialWhenManagedSystemUserIsCreated() {
        // Act + Assert
        assertThatThrownBy(() ->
            User.managed(UUID.randomUUID(), "system", null, Set.of(), "System", "User")
        ).isInstanceOfSatisfying(UserRuleViolation.class, exception ->
            assertThat(exception.reason()).isEqualTo(UserRuleViolation.Reason.SYSTEM_INITIAL_PASSWORD_REQUIRED)
        );
    }

    /**
     * Verifies initial-only managed credential behavior.
     *
     * Given: a persisted User that already has a password hash and different managed input.
     * Expect: initialization reports no change and preserves the persisted hash.
     */
    @Test
    @DisplayName("preserves an existing credential during managed initialization")
    void shouldPreserveExistingCredentialWhenManagedInputChanges() {
        // Arrange
        User user = User.restore(
            UUID.randomUUID(),
            "alice",
            Set.of("alice@example.com"),
            "Alice",
            "User",
            UserStatus.ACTIVE,
            "{bcrypt}existing"
        );

        // Act
        boolean changed = user.initializeCredential("{bcrypt}different");

        // Assert
        assertThat(changed).isFalse();
        assertThat(user.credential().passwordHash()).isEqualTo("{bcrypt}existing");
    }

    /**
     * Verifies managed profile reconciliation uses the same normalization rules as runtime creation.
     *
     * Given: an existing User and differently formatted desired profile values.
     * Expect: the aggregate stores normalized desired state and reports the mutation.
     */
    @Test
    @DisplayName("reconciles managed profile through canonical normalization")
    void shouldNormalizeProfileWhenManagedStateChanges() {
        // Arrange
        User user = User.restore(UUID.randomUUID(), "alice", Set.of(), "Old", "User", UserStatus.ACTIVE, null);

        // Act
        boolean changed = user.reconcileProfile(
            List.of("Alice@EXAMPLE.COM", " alice@example.com "),
            " Alice ",
            " User "
        );

        // Assert
        assertThat(changed).isTrue();
        assertThat(user.profile()).isEqualTo(new UserProfile(Set.of("alice@example.com"), "Alice", "User"));
    }

    /**
     * Verifies retained lifecycle state becomes immutable after the first retention transition.
     *
     * Given: an ACTIVE User retained at a fixed timestamp.
     * Expect: status and retainedAt are stored and later profile or credential mutation is rejected.
     */
    @Tag("testcase:PEOPLE-TC-0037:vx8Q84Dg")
    @Test
    @DisplayName("makes retained users read-only")
    void shouldMakeUserReadOnlyWhenRetained() {
        // Arrange
        Instant retainedAt = Instant.parse("2026-10-02T00:00:00Z");
        User user = User.restore(UUID.randomUUID(), "alice", Set.of(), "Alice", "User", UserStatus.ACTIVE, null);

        // Act
        boolean changed = user.retain(retainedAt);

        // Assert
        assertThat(changed).isTrue();
        assertThat(user.status()).isEqualTo(UserStatus.RETAINED);
        assertThat(user.retainedAt()).isEqualTo(retainedAt);
        assertThatThrownBy(() -> user.reconcileProfile(Set.of(), "Changed", "User")).isInstanceOfSatisfying(
            UserRuleViolation.class,
            exception -> assertThat(exception.reason()).isEqualTo(UserRuleViolation.Reason.RETAINED_USER_READ_ONLY)
        );
        assertThatThrownBy(() -> user.initializeCredential("{bcrypt}new")).isInstanceOfSatisfying(
            UserRuleViolation.class,
            exception -> assertThat(exception.reason()).isEqualTo(UserRuleViolation.Reason.RETAINED_USER_READ_ONLY)
        );
    }

    /**
     * Given: an ACTIVE User and immediate deletion.
     * Expect: the aggregate becomes TOMBSTONE without synthesizing retainedAt.
     */
    @Test
    @DisplayName("tombstones a live user without setting retainedAt")
    void shouldTombstoneLiveUserWithoutRetentionTimestamp() {
        // Arrange
        Instant tombstonedAt = Instant.parse("2026-10-03T00:00:00Z");
        User user = User.restore(
            UUID.randomUUID(),
            "alice",
            Set.of("alice@example.com"),
            "Alice",
            "User",
            UserStatus.ACTIVE,
            "{bcrypt}hash"
        );

        // Act
        boolean changed = user.tombstone(tombstonedAt);

        // Assert
        assertThat(changed).isTrue();
        assertThat(user.status()).isEqualTo(UserStatus.TOMBSTONE);
        assertThat(user.retainedAt()).isNull();
        assertThat(user.tombstonedAt()).isEqualTo(tombstonedAt);
        assertThat(user.credential().initialized()).isFalse();
        assertThatThrownBy(user::username).isInstanceOf(NullPointerException.class);
        assertThatThrownBy(user::profile).isInstanceOf(NullPointerException.class);
    }

    /**
     * Given: a RETAINED User with an existing retention timestamp.
     * Expect: tombstoning preserves retainedAt and records tombstonedAt once.
     */
    @Tag("testcase:PEOPLE-TC-0037:vx8Q84Dg")
    @Test
    @DisplayName("preserves retainedAt when a retained user is tombstoned")
    void shouldPreserveRetentionTimestampWhenTombstoned() {
        // Arrange
        Instant retainedAt = Instant.parse("2026-09-01T00:00:00Z");
        Instant tombstonedAt = Instant.parse("2026-10-03T00:00:00Z");
        User user = User.restore(
            UUID.randomUUID(),
            "alice",
            Set.of(),
            "Alice",
            "User",
            UserStatus.RETAINED,
            retainedAt,
            null,
            null
        );

        // Act
        user.tombstone(tombstonedAt);

        // Assert
        assertThat(user.status()).isEqualTo(UserStatus.TOMBSTONE);
        assertThat(user.retainedAt()).isEqualTo(retainedAt);
        assertThat(user.tombstonedAt()).isEqualTo(tombstonedAt);
        assertThatThrownBy(() -> user.reconcileProfile(Set.of(), "Changed", "User")).isInstanceOfSatisfying(
            UserRuleViolation.class,
            exception -> assertThat(exception.reason()).isEqualTo(UserRuleViolation.Reason.RETAINED_USER_READ_ONLY)
        );
    }

    /**
     * Verifies the system User cannot participate in managed deletion.
     *
     * Given: the persisted system User aggregate.
     * Expect: the aggregate rejects managed deletion with the dedicated rule.
     */
    @Test
    @DisplayName("rejects managed deletion of the system user")
    void shouldRejectManagedDeletionWhenUserIsSystem() {
        // Arrange
        User user = User.restore(
            UUID.randomUUID(),
            "system",
            Set.of(),
            "System",
            "User",
            UserStatus.ACTIVE,
            "{bcrypt}hash"
        );

        // Act + Assert
        assertThatThrownBy(user::requireManagedDeletionAllowed).isInstanceOfSatisfying(
            UserRuleViolation.class,
            exception ->
                assertThat(exception.reason()).isEqualTo(UserRuleViolation.Reason.SYSTEM_USER_DELETION_FORBIDDEN)
        );
    }

    /// Verifies credential replacement is not overwritten by managed provisioning.
    /// Given: a runtime User whose password was replaced in temporary mode.
    /// Expect: managed input leaves the hash, forced-change flag and revision intact.
    @Test
    @DisplayName("preserves a temporary credential during managed reconciliation")
    void shouldPreserveCredentialWhenManagedInputFollowsReplacement() {
        // Arrange
        User user = User.register(UUID.randomUUID(), "alice", Set.of(), "Alice", "User");
        user.replaceCredential("{bcrypt}temporary", true);

        // Act
        boolean changed = user.initializeCredential("{bcrypt}managed");

        // Assert
        assertThat(changed).isFalse();
        assertThat(user.credential()).isEqualTo(new UserCredential("{bcrypt}temporary", true, 1));
    }

    /// Verifies successive replacements advance the fence and can clear forced change.
    /// Given: an ACTIVE User with a temporary credential.
    /// Expect: a later permanent credential has a different revision and no change requirement.
    @Test
    @DisplayName("clears forced change and rotates the credential revision")
    void shouldRotateRevisionWhenPermanentPasswordReplacesTemporary() {
        // Arrange
        User user = User.register(UUID.randomUUID(), "alice", Set.of(), "Alice", "User");
        user.replaceCredential("{bcrypt}temporary", true);

        // Act
        user.replaceCredential("{bcrypt}permanent", false);

        // Assert
        assertThat(user.credential()).isEqualTo(new UserCredential("{bcrypt}permanent", false, 2));
    }

    /// Verifies the protected system account never enters the runtime password workflow.
    /// Given: the installed System User with an initialized credential.
    /// Expect: runtime replacement is rejected without changing the original credential.
    @Test
    @DisplayName("protects the installed System User credential")
    void shouldRejectReplacementWhenUserIsSystem() {
        // Arrange
        User user = User.managed(UUID.randomUUID(), "system", "{bcrypt}initial", Set.of(), "System", "User");

        // Act + Assert
        assertThatThrownBy(() -> user.replaceCredential("{bcrypt}new", true)).isInstanceOf(IllegalStateException.class);
        assertThat(user.credential()).isEqualTo(UserCredential.initial("{bcrypt}initial"));
    }
}
