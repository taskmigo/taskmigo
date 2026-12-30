package io.taskmigo.identity.user.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.audit.model.AuditChange;
import io.taskmigo.audit.model.AuditOperation;
import io.taskmigo.identity.user.UserException;
import io.taskmigo.identity.user.application.internal.UserCommandService;
import io.taskmigo.identity.user.domain.User;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("feature/authentication")
@Tag("feature/people")
class UserCredentialMutationServiceUnitTest {

    private final UserCommandService users = mock(UserCommandService.class);
    private final UserSessionStore sessions = mock(UserSessionStore.class);
    private final AuditRecorder audits = mock(AuditRecorder.class);
    private final UserCredentialMutationService service = new UserCredentialMutationService(
        this.users,
        this.sessions,
        this.audits
    );

    /// Verifies the credential and normal-session revocation are coordinated with a sensitive audit marker.
    /// Given: a locked ACTIVE User without credentials and a validated temporary password hash.
    /// Expect: a new credential revision, revocation of persisted authentication, and no hash in audit changes.
    @Test
    @DisplayName("rotates credential, revokes sessions and records a sensitive audit")
    void shouldRotateCredentialWhenExpectedRevisionMatches() {
        // Arrange
        User user = User.register(UUID.randomUUID(), "alice", Set.of(), "Alice", "User");
        when(this.users.findByIdForUpdate(user.id())).thenReturn(Optional.of(user));

        // Act
        this.service.replace(user.id(), 0, "{bcrypt}temporary", true);

        // Assert
        assertThat(user.credential().revision()).isEqualTo(1);
        assertThat(user.credential().changeRequired()).isTrue();
        verify(this.users).save(user);
        verify(this.sessions).revoke(user.id(), "alice");
        verify(this.audits).record(
            eq("user"),
            eq(user.id()),
            eq(AuditOperation.UPDATE),
            argThat(changes ->
                changes
                    .get()
                    .equals(
                        List.of(
                            AuditChange.sensitive("passwordHash"),
                            AuditChange.visible("passwordChangeRequired", false, true)
                        )
                    )
            )
        );
    }

    /// Verifies a previously validated password or challenge cannot overwrite a later administrator reset.
    /// Given: a User whose credential revision advanced to one before replacement acquires the lock.
    /// Expect: the old revision is rejected and no credential write, revocation or audit occurs.
    @Test
    @DisplayName("rejects a credential replacement using a stale revision")
    void shouldRejectReplacementWhenExpectedRevisionIsStale() {
        // Arrange
        User user = User.register(UUID.randomUUID(), "alice", Set.of(), "Alice", "User");
        user.replaceCredential("{bcrypt}latest", true);
        when(this.users.findByIdForUpdate(user.id())).thenReturn(Optional.of(user));

        // Act + Assert
        assertThatThrownBy(() -> this.service.replace(user.id(), 0, "{bcrypt}stale", false)).isInstanceOf(
            UserException.class
        );
        assertThat(user.credential().changeRequired()).isTrue();
        assertThat(user.credential().passwordHash()).isEqualTo("{bcrypt}latest");
        verify(this.users, never()).save(any());
        verifyNoInteractions(this.sessions, this.audits);
    }
}
