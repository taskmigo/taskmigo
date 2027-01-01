package io.taskmigo.identity.user.application;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import io.taskmigo.authorization.delegation.application.api.AccessInventory;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.identity.user.UserException;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.identity.user.application.internal.UserCommandService;
import io.taskmigo.identity.user.domain.User;
import java.time.Instant;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("feature/authentication")
@Tag("feature/people")
class DefaultUserCredentialServiceUnitTest {

    private final UserQueryRepository queries = mock(UserQueryRepository.class);
    private final UserCommandService users = mock(UserCommandService.class);
    private final UserCredentialMutationService mutations = mock(UserCredentialMutationService.class);
    private final DefaultUserCredentialService service = new DefaultUserCredentialService(
        this.queries,
        this.users,
        this.mutations,
        mock(AccessInventory.class)
    );
    private final ObjectAuthorizationPredicate<UserInfo> authorization = new ObjectAuthorizationPredicate<>() {
        @Override
        public boolean isAlwaysTrue() {
            return true;
        }

        @Override
        public boolean isAlwaysFalse() {
            return false;
        }
    };

    @Test
    @DisplayName("rejects self even with an unrestricted object grant")
    void shouldRejectSelf() {
        UUID actor = UUID.randomUUID();
        assertThatThrownBy(() ->
            this.service.setPassword(actor, actor, () -> this.authorization, "encoded", true)
        ).isInstanceOf(UserException.class);
        verifyNoInteractions(this.queries, this.mutations);
    }

    @Test
    @DisplayName("rejects System User and retained User even when visible")
    void shouldRejectIneligibleTargets() {
        UUID actor = UUID.randomUUID();
        User system = User.managed(UUID.randomUUID(), "system", "encoded", Set.of(), "System", "User");
        User retained = User.register(UUID.randomUUID(), "retained", Set.of(), "Retained", "User");
        retained.retain(Instant.parse("2026-01-01T00:00:00Z"));
        for (User target : Set.of(system, retained)) {
            when(this.queries.findForPassword(target.id(), this.authorization)).thenReturn(Optional.of(target));
            assertThatThrownBy(() ->
                this.service.setPassword(actor, target.id(), () -> this.authorization, "encoded", true)
            ).isInstanceOf(UserException.class);
        }
        verifyNoInteractions(this.mutations);
    }

    @Test
    @DisplayName("passes the selected permanent mode and observed revision to the credential mutation")
    void shouldReplaceEligibleTarget() {
        UUID actor = UUID.randomUUID();
        User target = User.register(UUID.randomUUID(), "alice", Set.of(), "Alice", "User");
        target.replaceCredential("temporary", true);
        when(this.queries.findForPassword(target.id(), this.authorization)).thenReturn(Optional.of(target));
        this.service.setPassword(actor, target.id(), () -> this.authorization, "permanent", false);
        verify(this.mutations).replace(target.id(), 1, "permanent", false);
    }

    @Test
    @DisplayName("rejects mandatory change using a superseded credential revision")
    void shouldRejectStaleTemporaryCredential() {
        User target = User.register(UUID.randomUUID(), "alice", Set.of(), "Alice", "User");
        target.replaceCredential("temporary", true);
        when(this.users.findByIdForUpdate(target.id())).thenReturn(Optional.of(target));
        assertThatThrownBy(() -> this.service.completeTemporaryPassword(target.id(), 0, "permanent")).isInstanceOf(
            UserException.class
        );
        verifyNoInteractions(this.mutations);
    }
}
