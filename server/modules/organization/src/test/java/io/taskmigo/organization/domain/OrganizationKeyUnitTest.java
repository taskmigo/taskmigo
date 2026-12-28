package io.taskmigo.organization.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

class OrganizationKeyUnitTest {

    /**
     * Verifies that Organization keys use one stable lowercase form.
     *
     * Given: a key with surrounding whitespace and uppercase ASCII letters.
     * Expect: the domain value contains the trimmed lowercase key.
     */
    @Tag("testcase:TKT-532:xrDnXxeZ")
    @Test
    @Tag("requirement:WORKSPACE-BR-0001")
    @Tag("issue:701")
    @DisplayName("normalizes an Organization key to its canonical lowercase form")
    void shouldNormalizeOrganizationKeyWhenInputHasWhitespaceAndUppercase() {
        // Arrange
        String input = "  Platform-Operations  ";

        // Act
        OrganizationKey key = OrganizationKey.of(input);

        // Assert
        assertThat(key.value()).isEqualTo("platform-operations");
    }

    /**
     * Verifies that unsupported Organization key punctuation is rejected before persistence.
     *
     * Given: a key with repeated separators.
     * Expect: a typed Organization domain rule violation reports INVALID_KEY.
     */
    @Tag("testcase:TKT-532:xrDnXxeZ")
    @Test
    @Tag("requirement:WORKSPACE-BR-0001")
    @Tag("issue:701")
    @DisplayName("rejects an invalid Organization key before persistence")
    void shouldRejectOrganizationKeyWhenItHasRepeatedSeparators() {
        // Arrange
        String input = "platform--operations";

        // Act + Assert
        assertThatThrownBy(() -> OrganizationKey.of(input))
            .isInstanceOf(OrganizationRuleViolation.class)
            .extracting(exception -> ((OrganizationRuleViolation) exception).reason())
            .isEqualTo(OrganizationRuleViolation.Reason.INVALID_KEY);
    }

    /**
     * Verifies that Organization key grammar accepts its length boundaries and rejects values outside the ASCII form.
     *
     * Given: a one-character key, a 100-character alphanumeric key, and keys that are 101 characters, contain a
     * non-ASCII letter, use an underscore, or have a leading or trailing hyphen.
     * Expect: the boundary values are accepted and every invalid value reports INVALID_KEY.
     */
    @Tag("testcase:TKT-533:Arw1ZPgu")
    @Test
    @Tag("requirement:WORKSPACE-BR-0001")
    @Tag("issue:701")
    @DisplayName("enforces Organization key character and length boundaries")
    void shouldEnforceAsciiAndLengthBoundariesWhenKeyIsValidated() {
        // Arrange
        String minimum = "a";
        String maximum = "a1".repeat(50);

        // Act
        OrganizationKey minimumKey = OrganizationKey.of(minimum);
        OrganizationKey maximumKey = OrganizationKey.of(maximum);

        // Assert
        assertThat(minimumKey.value()).isEqualTo(minimum);
        assertThat(maximumKey.value()).hasSize(100).isEqualTo(maximum);
        assertInvalidKey("a".repeat(101));
        assertInvalidKey("caf\u00e9");
        assertInvalidKey("platform_operations");
        assertInvalidKey("-platform");
        assertInvalidKey("platform-");
    }

    private void assertInvalidKey(String input) {
        assertThatThrownBy(() -> OrganizationKey.of(input))
            .isInstanceOf(OrganizationRuleViolation.class)
            .extracting(exception -> ((OrganizationRuleViolation) exception).reason())
            .isEqualTo(OrganizationRuleViolation.Reason.INVALID_KEY);
    }
}
