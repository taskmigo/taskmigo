package io.taskmigo.authorization.role.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.taskmigo.authorization.core.AccessScope;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("feature/access")
class RoleUnitTest {

    /**
     * Verifies stable Role code identity is preserved while mutable profile and Statement assignment are canonicalized.
     *
     * Given: a valid Role code containing spaces, a padded display name, and duplicate Statement ids.
     * Expect: code is preserved exactly, display name is trimmed, and direct Statement assignment uses set semantics.
     */
    @Test
    @DisplayName("preserves stable code and deduplicates direct statements")
    void shouldPreserveStableCodeAndDeduplicateStatementsWhenRoleIsCreated() {
        // Arrange
        UUID statementId = UUID.randomUUID();

        // Act
        Role role = Role.create(
            UUID.randomUUID(),
            AccessScope.INSTANCE,
            "  admin role  ",
            "  Administrator  ",
            null,
            List.of(statementId, statementId)
        );

        // Assert
        assertThat(role.code().value()).isEqualTo("  admin role  ");
        assertThat(role.profile().displayName()).isEqualTo("Administrator");
        assertThat(role.statementIds()).containsExactly(statementId);
    }

    /**
     * Verifies Role code syntax remains a domain invariant.
     *
     * Given: a Role code shorter than the established minimum length.
     * Expect: aggregate creation fails with the canonical code diagnostic.
     */
    @Test
    @DisplayName("rejects invalid role code")
    void shouldRejectRoleCreationWhenCodeViolatesCanonicalFormat() {
        // Arrange
        UUID id = UUID.randomUUID();

        // Act + Assert
        assertThatThrownBy(() -> Role.create(id, AccessScope.INSTANCE, "short", "Reader", null, Set.of()))
            .isInstanceOf(RoleRuleViolation.class)
            .hasMessage("code must match [a-zA-Z0-9_ -]{6,255}");
    }

    /**
     * Verifies managed reconciliation owns both mutable Role profile and direct Statement assignment.
     *
     * Given: an existing Role with one profile and Statement set.
     * Expect: reconciling new managed state changes profile and direct Statement assignment without changing code.
     */
    @Tag("testcase:ACCESS-TC-0022:huHfjdKX")
    @Test
    @DisplayName("reconciles mutable profile and direct statements")
    void shouldReconcileProfileAndStatementsWhenManagedStateChanges() {
        // Arrange
        UUID oldStatement = UUID.randomUUID();
        UUID newStatement = UUID.randomUUID();
        Role role = Role.restore(
            UUID.randomUUID(),
            AccessScope.INSTANCE,
            "reader",
            "Reader",
            null,
            Set.of(oldStatement),
            true
        );

        // Act
        boolean changed = role.reconcile("Updated Reader", "managed", Set.of(newStatement));

        // Assert
        assertThat(changed).isTrue();
        assertThat(role.code().value()).isEqualTo("reader");
        assertThat(role.profile().displayName()).isEqualTo("Updated Reader");
        assertThat(role.statementIds()).containsExactly(newStatement);
    }

    /**
     * Verifies that people cannot change what the product installs.
     *
     * Given: a managed Role and an ordinary one, both named Reader.
     * Expect: a requested change is refused with reason MANAGED for the managed Role only.
     */
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0016")
    @DisplayName("lets people change only Roles that the product did not install")
    void shouldRejectUpdateWhenRoleIsManaged() {
        // Arrange
        Role managed = Role.restore(
            UUID.randomUUID(),
            AccessScope.INSTANCE,
            "administrator",
            "Reader",
            null,
            Set.of(),
            true
        );
        Role ordinary = Role.create(UUID.randomUUID(), AccessScope.INSTANCE, "reader", "Reader", null, Set.of());
        UUID statementId = UUID.randomUUID();

        // Act + Assert
        assertThatThrownBy(() -> managed.update("Writer", null, Set.of(statementId))).isInstanceOfSatisfying(
            RoleRuleViolation.class,
            exception -> assertThat(exception.reason()).isEqualTo(RoleRuleViolation.Reason.MANAGED)
        );
        assertThat(managed.statementIds()).isEmpty();
        assertThat(ordinary.update("Writer", null, Set.of(statementId))).isTrue();
        assertThat(ordinary.statementIds()).containsExactly(statementId);
    }
}
