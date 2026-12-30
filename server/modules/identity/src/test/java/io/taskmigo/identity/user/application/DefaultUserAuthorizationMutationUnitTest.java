package io.taskmigo.identity.user.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.authorization.subject.application.api.SubjectGrantAssignmentService;
import io.taskmigo.authorization.subject.application.api.SubjectGrantQueryService;
import io.taskmigo.foundation.DomainFailureType;
import io.taskmigo.identity.user.UserException;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.identity.user.UserStatus;
import io.taskmigo.identity.user.application.internal.UserCommandService;
import io.taskmigo.identity.user.application.internal.UserDeletionLifecycleService;
import io.taskmigo.identity.user.domain.User;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("feature/access")
@Tag("feature/people")
class DefaultUserAuthorizationMutationUnitTest {

    private static final Instant NOW = Instant.parse("2026-10-10T00:00:00Z");

    /**
     * Given: the delete Object Authorization query cannot resolve the target.
     * Expect: deletion returns NOT_FOUND without probing or locking the unrestricted target.
     */
    @Test
    @DisplayName("returns not found before locking when delete target is not authorized")
    void shouldReturnNotFoundBeforeLockingWhenDeleteTargetIsNotAuthorized() {
        // Arrange
        UUID userId = UUID.randomUUID();
        UserQueryRepository users = mock(UserQueryRepository.class);
        UserCommandService commands = mock(UserCommandService.class);
        UserDeletionLifecycleService deletion = mock(UserDeletionLifecycleService.class);
        ObjectAuthorizationPredicate<UserInfo> authorization = authorization();
        when(users.findForDelete(userId, authorization)).thenReturn(Optional.empty());
        DefaultUserService service = service(
            users,
            commands,
            mock(SubjectGrantQueryService.class),
            mock(SubjectGrantAssignmentService.class),
            deletion
        );

        // Act + Assert
        assertThatThrownBy(() -> service.delete(userId, authorization)).isInstanceOfSatisfying(
            UserException.class,
            exception -> assertThat(exception.type()).isEqualTo(DomainFailureType.NOT_FOUND)
        );
        verify(commands, never()).findByIdForUpdate(any());
        verify(deletion, never()).delete(any(), any());
    }

    /**
     * Given: Object Authorization resolves a mutable delete target.
     * Expect: the authorized resolution is the mutation target and no unrestricted second lookup is performed.
     */
    @Test
    @DisplayName("does not perform an unrestricted second lookup after delete authorization")
    void shouldNotPerformUnrestrictedSecondLookupAfterDeleteAuthorization() {
        // Arrange
        UUID userId = UUID.randomUUID();
        User target = activeUser(userId);
        UserQueryRepository users = mock(UserQueryRepository.class);
        UserCommandService commands = mock(UserCommandService.class);
        UserDeletionLifecycleService deletion = mock(UserDeletionLifecycleService.class);
        ObjectAuthorizationPredicate<UserInfo> authorization = authorization();
        when(users.findForDelete(userId, authorization)).thenReturn(Optional.of(target));
        DefaultUserService service = service(
            users,
            commands,
            mock(SubjectGrantQueryService.class),
            mock(SubjectGrantAssignmentService.class),
            deletion
        );

        // Act
        service.delete(userId, authorization);

        // Assert
        verify(commands, never()).findByIdForUpdate(userId);
        verify(deletion).delete(eq(target), any());
    }

    private static DefaultUserService service(
        UserQueryRepository users,
        UserCommandService commands,
        SubjectGrantQueryService queries,
        SubjectGrantAssignmentService assignments,
        UserDeletionLifecycleService deletion
    ) {
        return new DefaultUserService(
            users,
            commands,
            queries,
            assignments,
            deletion,
            mock(AuditRecorder.class),
            Clock.fixed(NOW, ZoneOffset.UTC)
        );
    }

    private static ObjectAuthorizationPredicate<UserInfo> authorization() {
        return new ObjectAuthorizationPredicate<>() {
            @Override
            public boolean isAlwaysTrue() {
                return false;
            }

            @Override
            public boolean isAlwaysFalse() {
                return false;
            }
        };
    }

    private static User activeUser(UUID id) {
        return User.restore(id, "active-user", Set.of(), "Active", "User", UserStatus.ACTIVE, null, null, null);
    }

    private static User retainedUser(UUID id) {
        return User.restore(
            id,
            "retained-user",
            Set.of(),
            "Retained",
            "User",
            UserStatus.RETAINED,
            NOW.minusSeconds(60),
            null,
            null
        );
    }
}
