package io.taskmigo.identity.user.application;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.authorization.delegation.AccessDelegation;
import io.taskmigo.authorization.delegation.application.api.AccessInventory;
import io.taskmigo.authorization.subject.application.api.SubjectGrantAssignmentService;
import io.taskmigo.identity.group.application.api.GroupService;
import io.taskmigo.identity.membership.application.api.MembershipService;
import io.taskmigo.identity.user.UserException;
import io.taskmigo.identity.user.application.internal.UserCommandService;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("feature/people")
class UserRegistrationApplicationServiceUnitTest {

    /// Verifies that nobody is registered when there is no Global Group to join.
    @Test
    @Tag("requirement:USER-FR-0004")
    @DisplayName("Should refuse registration when the Global Group is not installed")
    void shouldRefuseRegistrationWithoutGlobalGroup() {
        // Arrange
        UserCommandService users = mock(UserCommandService.class);
        SubjectGrantAssignmentService grantAssignments = mock(SubjectGrantAssignmentService.class);
        GroupService groups = mock(GroupService.class);
        MembershipService memberships = mock(MembershipService.class);
        AuditRecorder audits = mock(AuditRecorder.class);
        when(groups.globalGroupId()).thenReturn(Optional.empty());
        UserRegistrationApplicationService service = new UserRegistrationApplicationService(
            users,
            grantAssignments,
            groups,
            memberships,
            mock(AccessInventory.class),
            audits
        );

        // Act / Assert
        assertThatThrownBy(() ->
            service.register("ada", Set.of(), "Ada", "Lovelace", Set.of(), Set.of(), mock(AccessDelegation.class))
        ).isInstanceOf(UserException.class);
        verifyNoInteractions(users, grantAssignments, memberships, audits);
    }
}
