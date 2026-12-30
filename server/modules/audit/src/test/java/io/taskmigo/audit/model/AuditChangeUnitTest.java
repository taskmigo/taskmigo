package io.taskmigo.audit.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("feature/audit")
class AuditChangeUnitTest {

    /**
     * Verifies that a sensitive audit change cannot retain either side of the field diff.
     *
     * Given: a sensitive passwordHash change that still contains a previous value.
     * Expect: construction is rejected before the change can reach audit persistence.
     */
    @Tag("testcase:AUDIT-TC-0009:JU_qFqLo")
    @Test
    @DisplayName("rejects sensitive audit changes that still contain values")
    void shouldRejectValuesWhenChangeIsSensitive() {
        // Arrange
        String secret = "secret";

        // Act + Assert
        assertThatThrownBy(() -> new AuditChange("passwordHash", secret, null, true))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("Sensitive audit changes");
    }

    /**
     * Verifies that a field whose name declares a credential or contact detail never keeps its values.
     *
     * Given: a password hash, the email addresses of a User and a Ticket Field that holds an API key.
     * Expect: sensitive changes that name the field only.
     */
    @Tag("testcase:AUDIT-TC-0009:JU_qFqLo")
    @Test
    @Tag("requirement:AUDIT-FR-0006")
    @DisplayName("omits the values of fields that are sensitive by name")
    void shouldOmitValuesWhenFieldNameIsSensitive() {
        assertThat(AuditChange.visible("passwordHash", "{bcrypt}old", "{bcrypt}new")).isEqualTo(
            AuditChange.sensitive("passwordHash")
        );
        assertThat(AuditChange.visible("emails", List.of("a@example.com"), List.of())).isEqualTo(
            AuditChange.sensitive("emails")
        );
        assertThat(AuditChange.visible("customFields.api_key", null, "k-1")).isEqualTo(
            AuditChange.sensitive("customFields.api_key")
        );
    }

    /**
     * Verifies that a credential written into ordinary text is masked while the rest of the change stays readable.
     *
     * Given: a Ticket title that gains a password.
     * Expect: both titles, with a mask in place of the password.
     */
    @Tag("testcase:AUDIT-TC-0010:U7ih2-l8")
    @Test
    @Tag("requirement:AUDIT-FR-0013")
    @DisplayName("masks credentials inside ordinary values")
    void shouldMaskCredentialsInsideValues() {
        var change = AuditChange.visible("title", "Sign-in fails", "Sign-in fails with password=hunter2");

        assertThat(change).isEqualTo(
            new AuditChange("title", "Sign-in fails", "Sign-in fails with password=[masked:password]", false)
        );
    }

    /**
     * Verifies that history never shows a change whose two sides look the same.
     *
     * Given: a title in which only the email address changed.
     * Expect: a sensitive change.
     */
    @Test
    @Tag("requirement:AUDIT-FR-0013")
    @DisplayName("marks a change as sensitive when masking hides the difference")
    void shouldMarkSensitiveWhenMaskingHidesDifference() {
        var change = AuditChange.visible("title", "Ask a@example.com", "Ask b@example.com");

        assertThat(change).isEqualTo(AuditChange.sensitive("title"));
    }
}
