package io.taskmigo.identity.user.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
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
import io.taskmigo.identity.group.application.api.GroupService;
import io.taskmigo.identity.membership.application.api.MembershipService;
import io.taskmigo.identity.user.UserException;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.identity.user.application.internal.UserCommandService;
import io.taskmigo.identity.user.domain.User;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("requirement:USER-FR-0008")
@Tag("feature/people")
class UserUpdateApplicationServiceUnitTest {

    private final UserQueryRepository queries = mock(UserQueryRepository.class);
    private final UserCommandService users = mock(UserCommandService.class);
    private final SubjectGrantQueryService grantQueries = mock(SubjectGrantQueryService.class);
    private final SubjectGrantAssignmentService grantAssignments = mock(SubjectGrantAssignmentService.class);
    private final GroupService groups = mock(GroupService.class);
    private final MembershipService memberships = mock(MembershipService.class);
    private final AccessInventory access = mock(AccessInventory.class);
    private final AuditRecorder audits = mock(AuditRecorder.class);
    private final UserUpdateApplicationService service = new UserUpdateApplicationService(
        this.queries,
        this.users,
        this.grantQueries,
        this.grantAssignments,
        this.groups,
        this.memberships,
        this.access,
        this.audits
    );

    /**
     * Given: Object Authorization cannot resolve the target.
     * Expect: NOT_FOUND without any write or audit.
     */
    @Test
    @DisplayName("returns not found without writing when the target is not authorized")
    void shouldReturnNotFoundWhenTargetIsNotAuthorized() {
        UUID id = UUID.randomUUID();
        ObjectAuthorizationPredicate<UserInfo> authorization = authorization();
        when(this.queries.findForUpdate(id, authorization)).thenReturn(Optional.empty());

        assertThatThrownBy(() ->
            this.service.update(id, authorization, null, "Ada", null, Set.of(), Set.of(), _ -> {})
        ).isInstanceOfSatisfying(UserException.class, exception ->
            assertThat(exception.type()).isEqualTo(DomainFailureType.NOT_FOUND)
        );
        verify(this.users, never()).save(any());
        verify(this.grantAssignments, never()).setRoles(any(), any(), any());
        verify(this.memberships, never()).setGroupsForUser(any(), any(), any());
        verify(this.audits, never()).record(any(String.class), any(UUID.class), any(), any());
    }

    /**
     * Given: an update that changes the name and replaces both Roles and Groups.
     * Expect: every part is written once and a single audit entry is recorded.
     */
    @Test
    @DisplayName("writes profile, roles and groups together with one audit entry")
    void shouldWriteProfileRolesAndGroupsTogether() {
        UUID id = UUID.randomUUID();
        UUID oldRole = UUID.randomUUID();
        UUID newRole = UUID.randomUUID();
        UUID oldGroup = UUID.randomUUID();
        UUID newGroup = UUID.randomUUID();
        User target = User.register(id, "ada", Set.of("ada@example.com"), "Ada", "Lovelace");
        ObjectAuthorizationPredicate<UserInfo> authorization = authorization();
        when(this.queries.findForUpdate(id, authorization)).thenReturn(Optional.of(target));
        when(this.grantQueries.roleIds(any(), any())).thenReturn(Set.of(oldRole));
        when(this.memberships.groupsForUser(AccessScope.INSTANCE, id)).thenReturn(Set.of(oldGroup));
        when(this.access.ofUser(id)).thenReturn(AccessState.NOTHING);

        this.service.update(
            id,
            authorization,
            Set.of("ada@example.com"),
            "Ada",
            "King",
            Set.of(newRole),
            Set.of(newGroup),
            _ -> {}
        );

        assertThat(target.profile().lastName()).isEqualTo("King");
        verify(this.users).save(target);
        verify(this.groups).requireGroups(AccessScope.INSTANCE, Set.of(newGroup));
        verify(this.grantAssignments).setRoles(eq(AccessScope.INSTANCE), any(), eq(Set.of(newRole)));
        verify(this.memberships).setGroupsForUser(AccessScope.INSTANCE, id, Set.of(newGroup));
        verify(this.audits).record(eq("user"), eq(id), eq(AuditOperation.UPDATE), any());
    }

    /**
     * Given: an update equal to the current state.
     * Expect: nothing is saved or audited.
     */
    @Tag("testcase:PEOPLE-TC-0014:oramJM0A")
    @Test
    @DisplayName("records nothing when the update changes nothing")
    void shouldRecordNothingWhenNothingChanges() {
        UUID id = UUID.randomUUID();
        UUID role = UUID.randomUUID();
        UUID group = UUID.randomUUID();
        User target = User.register(id, "ada", Set.of("ada@example.com"), "Ada", "Lovelace");
        ObjectAuthorizationPredicate<UserInfo> authorization = authorization();
        when(this.queries.findForUpdate(id, authorization)).thenReturn(Optional.of(target));
        when(this.grantQueries.roleIds(any(), any())).thenReturn(Set.of(role));
        when(this.memberships.groupsForUser(AccessScope.INSTANCE, id)).thenReturn(Set.of(group));
        when(this.access.ofUser(id)).thenReturn(AccessState.NOTHING);

        this.service.update(
            id,
            authorization,
            Set.of("Ada@Example.com"),
            " Ada ",
            "Lovelace",
            Set.of(role),
            Set.of(group),
            _ -> {}
        );

        verify(this.users, never()).save(any());
        verify(this.grantAssignments, never()).setRoles(any(), any(), any());
        verify(this.memberships, never()).setGroupsForUser(any(), any(), any());
        verify(this.audits, never()).record(any(String.class), any(UUID.class), any(), any());
    }

    /**
     * Given: a blank last name.
     * Expect: INVALID_INPUT and nothing written.
     */
    @Test
    @DisplayName("rejects a blank name without writing")
    void shouldRejectBlankName() {
        UUID id = UUID.randomUUID();
        User target = User.register(id, "ada", Set.of(), "Ada", "Lovelace");
        ObjectAuthorizationPredicate<UserInfo> authorization = authorization();
        when(this.queries.findForUpdate(id, authorization)).thenReturn(Optional.of(target));

        assertThatThrownBy(() ->
            this.service.update(id, authorization, null, null, " ", null, null, _ -> {})
        ).isInstanceOfSatisfying(UserException.class, exception ->
            assertThat(exception.type()).isEqualTo(DomainFailureType.INVALID_INPUT)
        );
        verify(this.users, never()).save(any());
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
}
