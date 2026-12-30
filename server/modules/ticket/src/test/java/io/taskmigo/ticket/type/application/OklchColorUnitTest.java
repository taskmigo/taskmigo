package io.taskmigo.ticket.type.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.taskmigo.ticket.type.domain.OklchColor;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("feature/ticket-types")
class OklchColorUnitTest {

    /**
     * Verifies that valid opaque OKLCH values retain their color components without rounding.
     *
     * Given: boundary values and a decimal representation containing insignificant zeros.
     * Expect: canonical strings preserve the numeric components and remove insignificant zeros.
     */
    @Test
    @DisplayName("should normalize valid OKLCH color components")
    void shouldNormalizeColorWhenComponentsAreValid() {
        // Arrange
        String source = "oklch(0.637000 0.2370 25.3310)";

        // Act
        OklchColor color = new OklchColor(source);

        // Assert
        assertThat(color.value()).isEqualTo("oklch(0.637 0.237 25.331)");
        assertThat(new OklchColor("oklch(1.000000 0.400000 359.999999)").value()).isEqualTo("oklch(1 0.4 359.999999)");
        assertThat(new OklchColor("oklch(0 0 0)").value()).isEqualTo("oklch(0 0 0)");
    }

    /**
     * Verifies rejection of malformed or out-of-range appearance values.
     *
     * Given: non-OKLCH CSS values, alpha, injection, excessive precision, and invalid components.
     * Expect: constructing a color fails rather than persisting an invalid or executable CSS expression.
     */
    @Test
    @DisplayName("should reject unsupported syntax and components outside the allowed range")
    void shouldRejectColorWhenSyntaxOrComponentsAreInvalid() {
        // Arrange
        List<String> invalid = List.of(
            "#ff0000",
            "rgb(255 0 0)",
            "oklch(0.5 0.1 1 / 0.5)",
            "oklch(1.01 0 0)",
            "oklch(0.5 0.400001 10)",
            "oklch(0.5 0.1 360)",
            "oklch(0.5 0.1 -1)",
            "oklch(0.1234567 0 0)",
            "oklch(00.5 0 0)",
            "oklch(0.5 0.1 2);background:red",
            "oklch(0.5 0.1 2)\n"
        );

        // Act + Assert
        for (String value : invalid) {
            assertThatThrownBy(() -> new OklchColor(value)).isInstanceOf(IllegalArgumentException.class);
        }
    }

    /**
     * Verifies that oversized input is rejected without attempting to parse numeric components.
     *
     * Given: an OKLCH-shaped string with 100,000 extra digits or trailing characters.
     * Expect: each input is rejected and the longest supported valid input is accepted.
     */
    @Test
    @DisplayName("should reject oversized colors and accept the maximum valid length")
    void shouldRejectOversizedInputWhenColorExceedsMaximumLength() {
        // Arrange
        String longest = "oklch(1.000000 0.400000 359.999999)";
        String oversized = "oklch(0." + "0".repeat(100_000) + " 0 0)";
        String trailing = longest + " ".repeat(100_000);

        // Act + Assert
        assertThat(longest).hasSize(OklchColor.MAX_LENGTH);
        assertThat(new OklchColor(longest).value()).isEqualTo("oklch(1 0.4 359.999999)");
        assertThatThrownBy(() -> new OklchColor(oversized)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new OklchColor(trailing)).isInstanceOf(IllegalArgumentException.class);
    }
}
