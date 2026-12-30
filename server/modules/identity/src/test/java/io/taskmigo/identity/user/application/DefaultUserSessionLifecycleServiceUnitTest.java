package io.taskmigo.identity.user.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import io.taskmigo.identity.user.UserStatus;
import io.taskmigo.identity.user.application.internal.UserCommandService;
import io.taskmigo.identity.user.domain.User;
import java.time.Instant;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

@Tag("feature/authentication")
@Tag("feature/people")
class DefaultUserSessionLifecycleServiceUnitTest {

    private final UserCommandService users = mock(UserCommandService.class);
    private final DefaultUserSessionLifecycleService service = new DefaultUserSessionLifecycleService(this.users);

    /// Verifies that active accounts can persist session state after locking their row.
    /// Given: a persisted ACTIVE User and a write callback.
    /// Expect: the callback runs and the operation reports success.
    @Test
    @DisplayName("allows session writes for the locked active User")
    void shouldRunCallbackWhenPersistedUserIsActive() {
        // Arrange
        UUID id = UUID.randomUUID();
        when(this.users.findByIdForUpdate(id)).thenReturn(Optional.of(user(id, UserStatus.ACTIVE)));
        AtomicBoolean called = new AtomicBoolean();
        // Act
        boolean result = this.service.runIfCredentialCurrent(id, 0, () -> called.set(true));
        // Assert
        assertThat(result).isTrue();
        assertThat(called).isTrue();
    }

    /// Verifies that inactive accounts cannot create or recreate authenticated state.
    /// Given: a persisted User in any status other than ACTIVE.
    /// Expect: no callback executes and the operation reports rejection.
    @ParameterizedTest
    @EnumSource(value = UserStatus.class, mode = EnumSource.Mode.EXCLUDE, names = "ACTIVE")
    @DisplayName("rejects session writes for every inactive lifecycle state")
    void shouldRejectCallbackWhenPersistedUserIsInactive(UserStatus status) {
        // Arrange
        UUID id = UUID.randomUUID();
        when(this.users.findByIdForUpdate(id)).thenReturn(Optional.of(user(id, status)));
        AtomicBoolean called = new AtomicBoolean();
        // Act
        boolean result = this.service.runIfCredentialCurrent(id, 0, () -> called.set(true));
        // Assert
        assertThat(result).isFalse();
        assertThat(called).isFalse();
    }

    /// Verifies that an old identity cannot attach writes to a replacement account.
    /// Given: a User UUID which no longer exists.
    /// Expect: the callback does not run even if a different User reuses its username.
    @Test
    @DisplayName("rejects session writes when the stable User id is missing")
    void shouldRejectCallbackWhenUserIsMissing() {
        // Arrange
        UUID id = UUID.randomUUID();
        AtomicBoolean called = new AtomicBoolean();
        // Act
        boolean result = this.service.runIfCredentialCurrent(id, 0, () -> called.set(true));
        // Assert
        assertThat(result).isFalse();
        assertThat(called).isFalse();
    }

    /// Verifies storage errors propagate to the enclosing transaction.
    /// Given: an ACTIVE User whose session write throws.
    /// Expect: the original exception escapes so the transaction can roll back.
    @Test
    @DisplayName("propagates session persistence failures")
    void shouldPropagateFailureWhenCallbackThrows() {
        // Arrange
        UUID id = UUID.randomUUID();
        when(this.users.findByIdForUpdate(id)).thenReturn(Optional.of(user(id, UserStatus.ACTIVE)));
        // Act + Assert
        assertThatThrownBy(() ->
            this.service.runIfCredentialCurrent(id, 0, () -> {
                throw new IllegalStateException("write failed");
            })
        )
            .isInstanceOf(IllegalStateException.class)
            .hasMessage("write failed");
    }

    /// Verifies revision mismatches prevent authenticated writes while the User row is locked.
    /// Given: a credential replaced after a normal session was issued.
    /// Expect: the old revision cannot execute the persistence callback.
    @Test
    @DisplayName("rejects a late write from an earlier credential revision")
    void shouldRejectWriteWhenCredentialWasReplaced() {
        // Arrange
        UUID id = UUID.randomUUID();
        User user = user(id, UserStatus.ACTIVE);
        user.replaceCredential("{bcrypt}new", false);
        when(this.users.findByIdForUpdate(id)).thenReturn(Optional.of(user));
        AtomicBoolean called = new AtomicBoolean();

        // Act
        boolean result = this.service.runIfCredentialCurrent(id, 0, () -> called.set(true));

        // Assert
        assertThat(result).isFalse();
        assertThat(called).isFalse();
    }

    /// Verifies that even the current revision cannot persist ordinary authentication during forced change.
    /// Given: an ACTIVE User with revision one and a temporary password.
    /// Expect: the normal credential gate refuses to run the callback.
    @Test
    @DisplayName("rejects ordinary authentication when password change is required")
    void shouldRejectWriteWhenCredentialRequiresChange() {
        // Arrange
        UUID id = UUID.randomUUID();
        User user = user(id, UserStatus.ACTIVE);
        user.replaceCredential("{bcrypt}temporary", true);
        when(this.users.findByIdForUpdate(id)).thenReturn(Optional.of(user));
        AtomicBoolean called = new AtomicBoolean();

        // Act
        boolean result = this.service.runIfCredentialCurrent(id, 1, () -> called.set(true));

        // Assert
        assertThat(result).isFalse();
        assertThat(called).isFalse();
    }

    /// Verifies the current permanent password revision can still save normal sessions.
    /// Given: an ACTIVE User with a replacement permanent credential.
    /// Expect: the matching revision executes the callback.
    @Test
    @DisplayName("allows ordinary authentication for the current permanent revision")
    void shouldAllowWriteWhenCredentialIsCurrent() {
        // Arrange
        UUID id = UUID.randomUUID();
        User user = user(id, UserStatus.ACTIVE);
        user.replaceCredential("{bcrypt}permanent", false);
        when(this.users.findByIdForUpdate(id)).thenReturn(Optional.of(user));
        AtomicBoolean called = new AtomicBoolean();

        // Act
        boolean result = this.service.runIfCredentialCurrent(id, 1, () -> called.set(true));

        // Assert
        assertThat(result).isTrue();
        assertThat(called).isTrue();
    }

    private static User user(UUID id, UserStatus status) {
        Instant now = Instant.parse("2026-10-03T00:00:00Z");
        if (status == UserStatus.TOMBSTONE) {
            return User.restoreTombstone(id, null, now);
        }
        return User.restore(
            id,
            "session-user",
            Set.of(),
            "Session",
            "User",
            status,
            status == UserStatus.RETAINED ? now : null,
            null,
            null
        );
    }
}
