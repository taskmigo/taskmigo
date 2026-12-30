package io.taskmigo.identity.group.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.taskmigo.authorization.core.AccessScope;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("feature/people")
class GroupUnitTest {

    /**
     * Verifies canonical Group identity and profile normalization.
     *
     * Given: padded code and display-name values with an unchanged description.
     * Expect: code/display name are trimmed while the optional description is preserved verbatim.
     */
    @Test
    @DisplayName("normalizes stable code and mutable profile state")
    void shouldNormalizeGroupWhenCreatedFromRuntimeInput() {
        // Arrange
        UUID id = UUID.randomUUID();

        // Act
        Group group = Group.create(id, AccessScope.INSTANCE, "  engineering ", " Engineering ", "  description  ");

        // Assert
        assertThat(group.id()).isEqualTo(id);
        assertThat(group.code().value()).isEqualTo("engineering");
        assertThat(group.profile().displayName()).isEqualTo("Engineering");
        assertThat(group.profile().description()).isEqualTo("  description  ");
    }

    /**
     * Verifies stable Group identity is not rewritten during managed reconciliation.
     *
     * Given: an existing Group restored with code engineering and a changed display name.
     * Expect: profile changes while the stable code remains engineering.
     */
    @Test
    @DisplayName("preserves stable code when profile is reconciled")
    void shouldPreserveCodeWhenManagedProfileChanges() {
        // Arrange
        Group group = Group.restore(UUID.randomUUID(), AccessScope.INSTANCE, "engineering", "Engineering", null, true);

        // Act
        boolean changed = group.reconcileProfile(" Platform Engineering ", "managed");

        // Assert
        assertThat(changed).isTrue();
        assertThat(group.code().value()).isEqualTo("engineering");
        assertThat(group.profile().displayName()).isEqualTo("Platform Engineering");
        assertThat(group.profile().description()).isEqualTo("managed");
    }

    /**
     * Verifies required Group identity/profile fields are owned by the domain.
     *
     * Given: blank code or display-name input.
     * Expect: the canonical Group rule violation identifies the missing field.
     */
    @Test
    @DisplayName("rejects blank required Group fields")
    void shouldRejectCreationWhenRequiredFieldIsBlank() {
        // Act + Assert
        assertThatThrownBy(() ->
            Group.create(UUID.randomUUID(), AccessScope.INSTANCE, " ", "Engineering", null)
        ).isInstanceOfSatisfying(GroupRuleViolation.class, exception ->
            assertThat(exception.detail()).isEqualTo("code is required")
        );
        assertThatThrownBy(() ->
            Group.create(UUID.randomUUID(), AccessScope.INSTANCE, "engineering", " ", null)
        ).isInstanceOfSatisfying(GroupRuleViolation.class, exception ->
            assertThat(exception.detail()).isEqualTo("displayName is required")
        );
    }

    /**
     * Verifies that people cannot change what the product installs.
     *
     * Given: a managed Group and an ordinary one, both named Engineering.
     * Expect: a requested profile change is refused with reason MANAGED for the managed Group only.
     */
    @Test
    @Tag("requirement:GROUP-FR-0003")
    @DisplayName("lets people change only Groups that the product did not install")
    void shouldRejectProfileUpdateWhenGroupIsManaged() {
        // Arrange
        Group managed = Group.restore(UUID.randomUUID(), AccessScope.INSTANCE, "global", "Engineering", null, true);
        Group ordinary = Group.create(UUID.randomUUID(), AccessScope.INSTANCE, "engineering", "Engineering", null);

        // Act + Assert
        assertThatThrownBy(() -> managed.updateProfile("Platform", null)).isInstanceOfSatisfying(
            GroupRuleViolation.class,
            exception -> assertThat(exception.reason()).isEqualTo(GroupRuleViolation.Reason.MANAGED)
        );
        assertThat(managed.profile().displayName()).isEqualTo("Engineering");
        assertThat(ordinary.updateProfile("Platform", null)).isTrue();
        assertThat(ordinary.profile().displayName()).isEqualTo("Platform");
    }

    /**
     * Verifies that reconciliation takes over a Group that a person created under an installed code.
     *
     * Given: an ordinary Group whose profile already equals the installed definition.
     * Expect: reconciliation reports a change and the Group is managed afterwards.
     */
    @Test
    @DisplayName("marks a reconciled Group as managed")
    void shouldBecomeManagedWhenProfileIsReconciled() {
        // Arrange
        Group group = Group.create(UUID.randomUUID(), AccessScope.INSTANCE, "engineering", "Engineering", null);

        // Act
        boolean changed = group.reconcileProfile("Engineering", null);

        // Assert
        assertThat(changed).isTrue();
        assertThat(group.managed()).isTrue();
    }
}
