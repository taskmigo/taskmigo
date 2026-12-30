package io.taskmigo.authorization.role.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.audit.model.AuditOperation;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.delegation.AccessState;
import io.taskmigo.authorization.delegation.application.api.AccessInventory;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.authorization.role.RoleException;
import io.taskmigo.authorization.role.RoleInfo;
import io.taskmigo.authorization.role.application.api.RoleService;
import io.taskmigo.authorization.role.application.internal.RoleCommandService;
import io.taskmigo.authorization.role.domain.Role;
import io.taskmigo.authorization.statement.application.api.StatementService;
import io.taskmigo.foundation.DomainFailureType;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("requirement:AUTHORIZATION-FR-0016")
@Tag("feature/access")
@Tag("feature/audit")
class RoleManagementApplicationServiceUnitTest {

    private final RoleService roles = mock(RoleService.class);
    private final RoleQueryRepository queries = mock(RoleQueryRepository.class);
    private final RoleCommandService commands = mock(RoleCommandService.class);
    private final StatementService statements = mock(StatementService.class);
    private final AccessInventory access = mock(AccessInventory.class);
    private final AuditRecorder audits = mock(AuditRecorder.class);
    private final RoleManagementApplicationService service = new RoleManagementApplicationService(
        this.roles,
        this.queries,
        this.commands,
        this.statements,
        this.access,
        this.audits
    );

    /**
     * Verifies that every changed part of a Role is written once under one audit event.
     *
     * Given: a Role with one child and one Statement, and an update that replaces the name and both lists.
     * Expect: the Role and its children are written and exactly one UPDATE is recorded.
     */
    @Tag("testcase:ACCESS-TC-0051:GwPBqxwD")
    @Test
    @DisplayName("writes profile, statements and children together with one audit entry")
    void shouldWriteEveryPartWhenAllChange() {
        // Arrange
        Role role = Role.create(
            UUID.randomUUID(),
            AccessScope.INSTANCE,
            "reader",
            "Reader",
            "Old",
            Set.of(UUID.randomUUID())
        );
        UUID newChild = UUID.randomUUID();
        UUID newStatement = UUID.randomUUID();
        ObjectAuthorizationPredicate<RoleInfo> authorization = authorization();
        when(this.queries.findForUpdate(AccessScope.INSTANCE, role.id(), authorization)).thenReturn(Optional.of(role));
        when(this.queries.findByIds(Set.of(role.id()))).thenReturn(List.of(info(role.id(), UUID.randomUUID())));
        when(this.access.ofRole(AccessScope.INSTANCE, role.id())).thenReturn(AccessState.NOTHING);

        // Act
        this.service.update(
            AccessScope.INSTANCE,
            role.id(),
            authorization,
            " Writer ",
            null,
            Set.of(newChild),
            Set.of(newStatement),
            _ -> {}
        );

        // Assert
        assertThat(role.profile().displayName()).isEqualTo("Writer");
        assertThat(role.profile().description()).isEqualTo("Old");
        assertThat(role.statementIds()).containsExactly(newStatement);
        verify(this.commands).save(role);
        verify(this.roles).setChildRoles(AccessScope.INSTANCE, role.id(), Set.of(newChild));
        verify(this.audits).record(eq("role"), eq(role.id()), eq(AuditOperation.UPDATE), any());
    }

    /**
     * Verifies that an update equal to the current state is not a change.
     *
     * Given: a Role and an update with the same name, child and Statement.
     * Expect: nothing is written and nothing is recorded.
     */
    @Tag("testcase:ACCESS-TC-0051:GwPBqxwD")
    @Test
    @DisplayName("records nothing when the update changes nothing")
    void shouldRecordNothingWhenNothingChanges() {
        // Arrange
        UUID statement = UUID.randomUUID();
        UUID child = UUID.randomUUID();
        Role role = Role.create(UUID.randomUUID(), AccessScope.INSTANCE, "reader", "Reader", null, Set.of(statement));
        ObjectAuthorizationPredicate<RoleInfo> authorization = authorization();
        when(this.queries.findForUpdate(AccessScope.INSTANCE, role.id(), authorization)).thenReturn(Optional.of(role));
        when(this.queries.findByIds(Set.of(role.id()))).thenReturn(List.of(info(role.id(), child)));
        when(this.access.ofRole(AccessScope.INSTANCE, role.id())).thenReturn(AccessState.NOTHING);

        // Act
        this.service.update(
            AccessScope.INSTANCE,
            role.id(),
            authorization,
            "Reader",
            null,
            Set.of(child),
            Set.of(statement),
            _ -> {}
        );

        // Assert
        verify(this.commands, never()).save(any());
        verify(this.roles, never()).setChildRoles(any(), any(), any());
        verifyNoInteractions(this.audits);
    }

    /**
     * Verifies that an installed Role is neither changed nor deleted.
     *
     * Given: a managed Role that the caller may target.
     * Expect: update and deletion fail with CONFLICT before anything is written.
     */
    @Test
    @DisplayName("refuses to change or delete an installed role")
    void shouldReturnConflictWhenRoleIsManaged() {
        // Arrange
        Role role = Role.install(
            UUID.randomUUID(),
            AccessScope.INSTANCE,
            "administrator",
            "Administrator",
            null,
            Set.of()
        );
        ObjectAuthorizationPredicate<RoleInfo> authorization = authorization();
        when(this.queries.findForUpdate(AccessScope.INSTANCE, role.id(), authorization)).thenReturn(Optional.of(role));
        when(this.queries.findForDelete(AccessScope.INSTANCE, role.id(), authorization)).thenReturn(Optional.of(role));

        // Act + Assert
        assertThatThrownBy(() ->
            this.service.update(
                AccessScope.INSTANCE,
                role.id(),
                authorization,
                null,
                null,
                Set.of(UUID.randomUUID()),
                null,
                _ -> {}
            )
        ).isInstanceOfSatisfying(RoleException.class, exception ->
            assertThat(exception.type()).isEqualTo(DomainFailureType.CONFLICT)
        );
        assertThatThrownBy(() ->
            this.service.delete(AccessScope.INSTANCE, role.id(), authorization, _ -> {})
        ).isInstanceOfSatisfying(RoleException.class, exception ->
            assertThat(exception.type()).isEqualTo(DomainFailureType.CONFLICT)
        );
        verifyNoInteractions(this.commands, this.roles, this.audits);
    }

    private static RoleInfo info(UUID id, UUID childId) {
        RoleInfo child = new RoleInfo(childId, "child1", "Child", null, false, List.of());
        return new RoleInfo(id, "reader", "Reader", null, false, List.of(child));
    }

    private static ObjectAuthorizationPredicate<RoleInfo> authorization() {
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
}
