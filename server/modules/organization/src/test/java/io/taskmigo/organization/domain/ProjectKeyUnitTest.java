package io.taskmigo.organization.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

class ProjectKeyUnitTest {

    /**
     * Verifies that Project keys use one stable lowercase form.
     *
     * Given: a key with surrounding whitespace and uppercase ASCII letters.
     * Expect: the domain value contains the trimmed lowercase key.
     */
    @Tag("testcase:TKT-532:xrDnXxeZ")
    @Test
    @Tag("requirement:WORKSPACE-BR-0001")
    @Tag("issue:701")
    @DisplayName("normalizes a Project key to its canonical lowercase form")
    void shouldNormalizeProjectKeyWhenInputHasWhitespaceAndUppercase() {
        // Arrange
        String input = "  Delivery-Platform  ";

        // Act
        ProjectKey key = ProjectKey.of(input);

        // Assert
        assertThat(key.value()).isEqualTo("delivery-platform");
    }

    /**
     * Verifies that unsupported Project key punctuation is rejected before persistence.
     *
     * Given: a key with repeated separators.
     * Expect: a typed Organization domain rule violation reports INVALID_KEY.
     */
    @Tag("testcase:TKT-532:xrDnXxeZ")
    @Test
    @Tag("requirement:WORKSPACE-BR-0001")
    @Tag("issue:701")
    @DisplayName("rejects an invalid Project key before persistence")
    void shouldRejectProjectKeyWhenItHasRepeatedSeparators() {
        // Arrange
        String input = "delivery--platform";

        // Act + Assert
        assertThatThrownBy(() -> ProjectKey.of(input))
            .isInstanceOf(OrganizationRuleViolation.class)
            .extracting(exception -> ((OrganizationRuleViolation) exception).reason())
            .isEqualTo(OrganizationRuleViolation.Reason.INVALID_KEY);
    }

    /**
     * Verifies that Project key grammar accepts its length boundaries and rejects values outside the ASCII form.
     *
     * Given: a one-character key, a 100-character alphanumeric key, and keys that are 101 characters, contain a
     * non-ASCII letter, use an underscore, or have a leading or trailing hyphen.
     * Expect: the boundary values are accepted and every invalid value reports INVALID_KEY.
     */
    @Tag("testcase:TKT-533:Arw1ZPgu")
    @Test
    @Tag("requirement:WORKSPACE-BR-0001")
    @Tag("issue:701")
    @DisplayName("enforces Project key character and length boundaries")
    void shouldEnforceAsciiAndLengthBoundariesWhenKeyIsValidated() {
        // Arrange
        String minimum = "a";
        String maximum = "a1".repeat(50);

        // Act
        ProjectKey minimumKey = ProjectKey.of(minimum);
        ProjectKey maximumKey = ProjectKey.of(maximum);

        // Assert
        assertThat(minimumKey.value()).isEqualTo(minimum);
        assertThat(maximumKey.value()).hasSize(100).isEqualTo(maximum);
        assertInvalidKey("a".repeat(101));
        assertInvalidKey("caf\u00e9");
        assertInvalidKey("delivery_platform");
        assertInvalidKey("-delivery");
        assertInvalidKey("delivery-");
    }

    private void assertInvalidKey(String input) {
        assertThatThrownBy(() -> ProjectKey.of(input))
            .isInstanceOf(OrganizationRuleViolation.class)
            .extracting(exception -> ((OrganizationRuleViolation) exception).reason())
            .isEqualTo(OrganizationRuleViolation.Reason.INVALID_KEY);
    }
}
