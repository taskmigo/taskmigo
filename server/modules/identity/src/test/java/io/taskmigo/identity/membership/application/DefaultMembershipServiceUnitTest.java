package io.taskmigo.identity.membership.application;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.identity.group.application.api.GroupService;
import io.taskmigo.identity.user.UserException;
import io.taskmigo.identity.user.UserStatus;
import io.taskmigo.identity.user.application.internal.UserCommandService;
import io.taskmigo.identity.user.domain.User;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.NullMarked;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@NullMarked
@Tag("feature/people")
class DefaultMembershipServiceUnitTest {

    /**
     * Verifies Membership replacement mutates only changed direct memberships while holding the User mutation lock.
     *
     * Given: a User belongs to group A and to a Group of another access scope, and desired membership contains group B
     * only.
     * Expect: the User row is locked before membership state is read and only the changed memberships are persisted;
     * the one in the other access scope stays.
     */
    @Test
    @DisplayName("updates only changed direct memberships under the user lock")
    void shouldMutateOnlyChangedMembershipsWhenDesiredGroupsDiffer() {
        // Arrange
        UUID userId = UUID.randomUUID();
        UUID current = UUID.randomUUID();
        UUID requested = UUID.randomUUID();
        MembershipRepository memberships = mock(MembershipRepository.class);
        UUID elsewhere = UUID.randomUUID();
        when(memberships.groupsForUser(userId)).thenReturn(List.of(current, elsewhere));
        GroupService groups = mock(GroupService.class);
        when(groups.ownedGroups(AccessScope.INSTANCE, List.of(current, elsewhere))).thenReturn(Set.of(current));
        UserCommandService users = mock(UserCommandService.class);
        when(users.findByIdForUpdate(userId)).thenReturn(Optional.of(activeUser(userId)));
        var service = new DefaultMembershipService(memberships, groups, users);

        // Act
        service.setGroupsForUser(AccessScope.INSTANCE, userId, Set.of(requested));

        // Assert
        verify(users).findByIdForUpdate(userId);
        verify(groups).requireGroups(AccessScope.INSTANCE, Set.of(requested));
        verify(memberships).add(requested, userId);
        verify(memberships).remove(current, userId);
        verify(memberships, never()).remove(elsewhere, userId);
    }

    /**
     * Verifies duplicate requested memberships are collapsed before persistence.
     *
     * Given: the desired collection repeats the same Group id and the User has no current memberships.
     * Expect: the User is locked and the membership repository receives one targeted add.
     */
    @Test
    @DisplayName("deduplicates desired memberships before persistence")
    void shouldAddMembershipOnceWhenDesiredGroupsContainDuplicates() {
        // Arrange
        UUID userId = UUID.randomUUID();
        UUID groupId = UUID.randomUUID();
        MembershipRepository memberships = mock(MembershipRepository.class);
        when(memberships.groupsForUser(userId)).thenReturn(List.of());
        GroupService groups = mock(GroupService.class);
        UserCommandService users = mock(UserCommandService.class);
        when(users.findByIdForUpdate(userId)).thenReturn(Optional.of(activeUser(userId)));
        var service = new DefaultMembershipService(memberships, groups, users);

        // Act
        service.setGroupsForUser(AccessScope.INSTANCE, userId, List.of(groupId, groupId));

        // Assert
        verify(users).findByIdForUpdate(userId);
        verify(groups).requireGroups(AccessScope.INSTANCE, Set.of(groupId));
        verify(memberships).add(groupId, userId);
        verify(memberships, never()).remove(groupId, userId);
    }

    /**
     * Verifies a targeted membership add participates in the same per-User serialization policy.
     *
     * Given: an existing User and Group.
     * Expect: the User row lock is acquired before the membership row is inserted.
     */
    @Test
    @DisplayName("locks the user before adding a direct membership")
    void shouldLockUserWhenAddingMembership() {
        // Arrange
        UUID userId = UUID.randomUUID();
        UUID groupId = UUID.randomUUID();
        MembershipRepository memberships = mock(MembershipRepository.class);
        GroupService groups = mock(GroupService.class);
        UserCommandService users = mock(UserCommandService.class);
        when(users.findByIdForUpdate(userId)).thenReturn(Optional.of(activeUser(userId)));
        var service = new DefaultMembershipService(memberships, groups, users);

        // Act
        service.addMember(AccessScope.INSTANCE, groupId, userId);

        // Assert
        verify(groups).requireGroups(AccessScope.INSTANCE, Set.of(groupId));
        verify(users).findByIdForUpdate(userId);
        verify(memberships).add(groupId, userId);
    }

    /**
     * Verifies that a replacement cannot take a User out of the Global Group.
     *
     * Given: a User belongs to Global and another Group, and the desired Groups leave Global out.
     * Expect: a conflict, and no membership is added or removed.
     */
    @Test
    @DisplayName("refuses a replacement that leaves out the Global Group")
    void shouldRefuseReplacementWhenGlobalWouldBeRemoved() {
        // Arrange
        UUID userId = UUID.randomUUID();
        UUID global = UUID.randomUUID();
        UUID other = UUID.randomUUID();
        MembershipRepository memberships = mock(MembershipRepository.class);
        when(memberships.groupsForUser(userId)).thenReturn(List.of(global));
        GroupService groups = mock(GroupService.class);
        when(groups.ownedGroups(AccessScope.INSTANCE, List.of(global))).thenReturn(Set.of(global));
        when(groups.globalGroupId()).thenReturn(Optional.of(global));
        UserCommandService users = mock(UserCommandService.class);
        when(users.findByIdForUpdate(userId)).thenReturn(Optional.of(activeUser(userId)));
        var service = new DefaultMembershipService(memberships, groups, users);

        // Act + Assert
        assertThatThrownBy(() -> service.setGroupsForUser(AccessScope.INSTANCE, userId, Set.of(other)))
            .isInstanceOf(UserException.class)
            .hasMessageContaining("Global");
        verify(memberships, never()).add(any(), any());
        verify(memberships, never()).remove(any(), any());
    }

    private static User activeUser(UUID id) {
        return User.restore(id, "membership-user", Set.of(), "Membership", "User", UserStatus.ACTIVE, null);
    }
}
