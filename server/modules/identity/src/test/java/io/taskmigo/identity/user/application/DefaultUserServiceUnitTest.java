package io.taskmigo.identity.user.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.audit.model.AuditChange;
import io.taskmigo.audit.model.AuditOperation;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.subject.SubjectRef;
import io.taskmigo.authorization.subject.application.api.SubjectGrantAssignmentService;
import io.taskmigo.authorization.subject.application.api.SubjectGrantQueryService;
import io.taskmigo.identity.authorization.IdentitySubjects;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.identity.user.UserStatus;
import io.taskmigo.identity.user.application.internal.UserCommandService;
import io.taskmigo.identity.user.application.internal.UserDeletionLifecycleService;
import io.taskmigo.identity.user.domain.User;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

@Tag("feature/people")
class DefaultUserServiceUnitTest {

    private static final Instant NOW = Instant.parse("2026-09-28T00:00:00Z");

    /**
     * Verifies that direct Role mutation uses the same audit contract as all managed operations.
     *
     * Given: a mutable User whose direct Role assignment changes.
     * Expect: an UPDATE audit with the exact before/after Role IDs.
     */
    @Test
    @DisplayName("audits changed direct Roles after acquiring the User lock")
    void shouldAuditChangedRoles() {
        // Arrange
        UUID userId = UUID.randomUUID();
        UUID beforeId = UUID.randomUUID();
        UUID afterId = UUID.randomUUID();
        UserQueryRepository users = Mockito.mock(UserQueryRepository.class);
        UserCommandService commands = Mockito.mock(UserCommandService.class);
        SubjectGrantQueryService queries = Mockito.mock(SubjectGrantQueryService.class);
        SubjectGrantAssignmentService assignments = Mockito.mock(SubjectGrantAssignmentService.class);
        AuditRecorder audits = Mockito.mock(AuditRecorder.class);
        SubjectRef subject = IdentitySubjects.user(userId);
        when(commands.findByIdForUpdate(userId)).thenReturn(Optional.of(activeUser(userId)));
        when(queries.roleIds(AccessScope.INSTANCE, subject)).thenReturn(Set.of(beforeId));
        DefaultUserService service = service(users, commands, queries, assignments, audits);

        // Act
        service.setRoles(userId, List.of(afterId));

        // Assert
        var order = inOrder(commands, queries, assignments, audits);
        order.verify(commands).findByIdForUpdate(userId);
        order.verify(queries).roleIds(AccessScope.INSTANCE, subject);
        order.verify(assignments).setRoles(AccessScope.INSTANCE, subject, Set.of(afterId));
        AuditChange expected = AuditChange.visible(
            "roleIds",
            List.of(beforeId.toString()),
            List.of(afterId.toString())
        );
        order
            .verify(audits)
            .record(
                eq("user"),
                eq(userId),
                eq(AuditOperation.UPDATE),
                argThat(supplier -> supplier.get().equals(List.of(expected)))
            );
    }

    /**
     * Verifies that an unchanged Role assignment creates no audit record.
     *
     * Given: persisted direct Role IDs already equal the requested IDs.
     * Expect: mutation is skipped and recorder is not invoked.
     */
    @Test
    @DisplayName("skips audit when direct Roles are unchanged")
    void shouldNotAuditUnchangedRoles() {
        // Arrange
        UUID userId = UUID.randomUUID();
        UUID roleId = UUID.randomUUID();
        UserQueryRepository users = Mockito.mock(UserQueryRepository.class);
        UserCommandService commands = Mockito.mock(UserCommandService.class);
        SubjectGrantQueryService queries = Mockito.mock(SubjectGrantQueryService.class);
        SubjectGrantAssignmentService assignments = Mockito.mock(SubjectGrantAssignmentService.class);
        AuditRecorder audits = Mockito.mock(AuditRecorder.class);
        SubjectRef subject = IdentitySubjects.user(userId);
        when(commands.findByIdForUpdate(userId)).thenReturn(Optional.of(activeUser(userId)));
        when(queries.roleIds(AccessScope.INSTANCE, subject)).thenReturn(Set.of(roleId));

        // Act
        service(users, commands, queries, assignments, audits).setRoles(userId, List.of(roleId));

        // Assert
        verify(commands).findByIdForUpdate(userId);
        verify(assignments, never()).setRoles(any(), any(), any());
        verify(audits, never()).record(any(), any(UUID.class), any(), any());
    }

    /**
     * Verifies that names are looked up once per User and only for Users that still have one.
     *
     * Given: the identity of an existing User twice and the identity of an erased one.
     * Expect: one lookup with the two distinct identities and only the name of the existing User.
     */
    @Test
    @DisplayName("returns the names of the Users that still have one")
    void shouldReturnDisplayNamesWhenUsersStillHaveAName() {
        // Arrange
        UUID existing = UUID.randomUUID();
        UUID erased = UUID.randomUUID();
        UserQueryRepository users = Mockito.mock(UserQueryRepository.class);
        when(users.findAll(Set.of(existing, erased))).thenReturn(
            List.of(new UserInfo(existing, "jane", "Jane", "Miller", Set.of(), "Jane Miller"))
        );
        DefaultUserService service = service(
            users,
            Mockito.mock(UserCommandService.class),
            Mockito.mock(SubjectGrantQueryService.class),
            Mockito.mock(SubjectGrantAssignmentService.class),
            Mockito.mock(AuditRecorder.class)
        );

        // Act
        Map<UUID, String> names = service.displayNames(List.of(existing, erased, existing));

        // Assert
        assertThat(names).containsExactly(Map.entry(existing, "Jane Miller"));
    }

    private static DefaultUserService service(
        UserQueryRepository users,
        UserCommandService commands,
        SubjectGrantQueryService queries,
        SubjectGrantAssignmentService assignments,
        AuditRecorder audits
    ) {
        return new DefaultUserService(
            users,
            commands,
            queries,
            assignments,
            Mockito.mock(UserDeletionLifecycleService.class),
            audits,
            Clock.fixed(NOW, ZoneOffset.UTC)
        );
    }

    private static User activeUser(UUID id) {
        return User.restore(id, "test-user", Set.of(), "Test", "User", UserStatus.ACTIVE, null);
    }
}
