package io.taskmigo.identity.group.application;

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
import io.taskmigo.authorization.subject.application.api.SubjectGrantAssignmentService;
import io.taskmigo.authorization.subject.application.api.SubjectGrantQueryService;
import io.taskmigo.foundation.DomainFailureType;
import io.taskmigo.identity.group.GroupException;
import io.taskmigo.identity.group.GroupInfo;
import io.taskmigo.identity.group.application.api.GroupService;
import io.taskmigo.identity.group.application.internal.GroupCommandService;
import io.taskmigo.identity.group.domain.Group;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("requirement:GROUP-FR-0003")
@Tag("feature/people")
class GroupManagementApplicationServiceUnitTest {

    private final GroupService groups = mock(GroupService.class);
    private final GroupQueryRepository queries = mock(GroupQueryRepository.class);
    private final GroupCommandService commands = mock(GroupCommandService.class);
    private final GroupHierarchyRepository hierarchies = mock(GroupHierarchyRepository.class);
    private final SubjectGrantAssignmentService grantAssignments = mock(SubjectGrantAssignmentService.class);
    private final SubjectGrantQueryService grantQueries = mock(SubjectGrantQueryService.class);
    private final AccessInventory access = mock(AccessInventory.class);
    private final AuditRecorder audits = mock(AuditRecorder.class);
    private final GroupManagementApplicationService service = new GroupManagementApplicationService(
        this.groups,
        this.queries,
        this.commands,
        this.hierarchies,
        this.grantAssignments,
        this.grantQueries,
        this.access,
        this.audits
    );

    /**
     * Verifies that every changed part of a Group is written once under one audit event.
     *
     * Given: a Group with one child and one Role, and an update that clears the description and replaces both.
     * Expect: profile, children and Roles are written and exactly one UPDATE is recorded.
     */
    @Test
    @DisplayName("writes profile, children and roles together with one audit entry")
    void shouldWriteEveryPartWhenAllChange() {
        // Arrange
        Group group = Group.create(UUID.randomUUID(), AccessScope.INSTANCE, "engineering", "Engineering", "Old");
        UUID newChild = UUID.randomUUID();
        UUID newRole = UUID.randomUUID();
        ObjectAuthorizationPredicate<GroupInfo> authorization = authorization();
        when(this.queries.findForUpdate(AccessScope.INSTANCE, group.id(), authorization)).thenReturn(
            Optional.of(group)
        );
        when(this.queries.findByIds(Set.of(group.id()))).thenReturn(List.of(info(group.id(), UUID.randomUUID())));
        when(this.grantQueries.roleIds(any(), any())).thenReturn(Set.of(UUID.randomUUID()));
        when(this.access.ofGroup(any(), any())).thenReturn(AccessState.NOTHING);

        // Act
        this.service.update(
            AccessScope.INSTANCE,
            group.id(),
            authorization,
            " Platform ",
            " ",
            Set.of(newChild),
            Set.of(newRole),
            _ -> {}
        );

        // Assert
        assertThat(group.profile().displayName()).isEqualTo("Platform");
        assertThat(group.profile().description()).isNull();
        verify(this.commands).save(group);
        verify(this.groups).setChildGroups(AccessScope.INSTANCE, group.id(), Set.of(newChild));
        verify(this.grantAssignments).setRoles(eq(AccessScope.INSTANCE), any(), eq(Set.of(newRole)));
        verify(this.audits).record(eq("group"), eq(group.id()), eq(AuditOperation.UPDATE), any());
    }

    /**
     * Verifies that an update equal to the current state is not a change.
     *
     * Given: a Group and an update with the same name, child and Role, and no description.
     * Expect: nothing is written and nothing is recorded.
     */
    @Test
    @DisplayName("records nothing when the update changes nothing")
    void shouldRecordNothingWhenNothingChanges() {
        // Arrange
        Group group = Group.create(UUID.randomUUID(), AccessScope.INSTANCE, "engineering", "Engineering", "Builds");
        UUID child = UUID.randomUUID();
        UUID role = UUID.randomUUID();
        ObjectAuthorizationPredicate<GroupInfo> authorization = authorization();
        when(this.queries.findForUpdate(AccessScope.INSTANCE, group.id(), authorization)).thenReturn(
            Optional.of(group)
        );
        when(this.queries.findByIds(Set.of(group.id()))).thenReturn(List.of(info(group.id(), child)));
        when(this.grantQueries.roleIds(any(), any())).thenReturn(Set.of(role));
        when(this.access.ofGroup(any(), any())).thenReturn(AccessState.NOTHING);

        // Act
        this.service.update(
            AccessScope.INSTANCE,
            group.id(),
            authorization,
            "Engineering",
            null,
            Set.of(child),
            Set.of(role),
            _ -> {}
        );

        // Assert
        verify(this.commands, never()).save(any());
        verify(this.groups, never()).setChildGroups(any(), any(), any());
        verify(this.grantAssignments, never()).setRoles(any(), any(), any());
        verifyNoInteractions(this.audits);
    }

    /**
     * Verifies that an installed Group is neither changed nor deleted.
     *
     * Given: a managed Group that the caller may target.
     * Expect: update and deletion fail with CONFLICT before anything is written.
     */
    @Test
    @DisplayName("refuses to change or delete an installed group")
    void shouldReturnConflictWhenGroupIsManaged() {
        // Arrange
        Group group = Group.install(UUID.randomUUID(), AccessScope.INSTANCE, "global", "Global", null);
        ObjectAuthorizationPredicate<GroupInfo> authorization = authorization();
        when(this.queries.findForUpdate(AccessScope.INSTANCE, group.id(), authorization)).thenReturn(
            Optional.of(group)
        );
        when(this.queries.findForDelete(AccessScope.INSTANCE, group.id(), authorization)).thenReturn(
            Optional.of(group)
        );

        // Act + Assert
        assertThatThrownBy(() ->
            this.service.update(
                AccessScope.INSTANCE,
                group.id(),
                authorization,
                null,
                null,
                null,
                Set.of(UUID.randomUUID()),
                _ -> {}
            )
        ).isInstanceOfSatisfying(GroupException.class, exception ->
            assertThat(exception.type()).isEqualTo(DomainFailureType.CONFLICT)
        );
        assertThatThrownBy(() ->
            this.service.delete(AccessScope.INSTANCE, group.id(), authorization, _ -> {})
        ).isInstanceOfSatisfying(GroupException.class, exception ->
            assertThat(exception.type()).isEqualTo(DomainFailureType.CONFLICT)
        );
        verifyNoInteractions(this.commands, this.hierarchies, this.grantAssignments, this.audits);
    }

    private static GroupInfo info(UUID id, UUID childId) {
        GroupInfo child = new GroupInfo(childId, "child", "Child", null, false, List.of());
        return new GroupInfo(id, "engineering", "Engineering", null, false, List.of(child));
    }

    private static ObjectAuthorizationPredicate<GroupInfo> authorization() {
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
