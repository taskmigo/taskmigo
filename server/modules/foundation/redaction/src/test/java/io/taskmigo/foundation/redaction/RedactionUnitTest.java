package io.taskmigo.foundation.redaction;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.nio.file.Path;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import tools.jackson.databind.json.JsonMapper;

/// Runs the cases shared with the client's `redaction.unit.test.ts`, except the operations only telemetry uses.
@Tag("feature/platform")
class RedactionUnitTest {

    private record Case(String name, String operation, List<Object> input, @Nullable Object expected) {}

    static Stream<Arguments> sharedCases() {
        Path file = Path.of(Objects.requireNonNull(System.getProperty("taskmigo.redaction.cases")));
        return Stream.of(JsonMapper.builder().build().readValue(file.toFile(), Case[].class))
            .filter(shared -> !shared.operation().startsWith("telemetry"))
            .map(shared -> Arguments.of(shared.operation() + ": " + shared.name(), shared));
    }

    /**
     * Verifies one shared case, so the server and the client mask the same data the same way.
     *
     * Given: the operation and input of the case.
     * Expect: exactly the result the client also produces.
     */
    @ParameterizedTest(name = "{0}")
    @MethodSource("sharedCases")
    @DisplayName("masks like the client")
    void shouldMatchSharedCase(String name, Case shared) {
        // Arrange
        String first = shared.input().getFirst().toString();
        Object last = shared.input().getLast();

        // Act
        Object actual = switch (shared.operation()) {
            case "text" -> Redaction.text(first);
            case "url" -> Redaction.url(first);
            case "header" -> Redaction.header(first, last.toString());
            case "field" -> Redaction.field(first, last);
            case "value" -> Redaction.value(first, last);
            default -> throw new IllegalArgumentException("Unknown operation " + shared.operation());
        };

        // Assert
        assertThat(actual).as(name).isEqualTo(shared.expected());
    }

    /**
     * Verifies that typed values survive, because audit records store them as they are.
     *
     * Given: identifiers, dates, numbers and flags under an ordinary name.
     * Expect: the same instances.
     */
    @Test
    @DisplayName("keeps typed values that cannot hold a secret")
    void shouldKeepTypedValues() {
        List<Object> values = List.of(UUID.randomUUID(), Instant.EPOCH, new BigDecimal("1.50"), true);

        assertThat(Redaction.field("values", values)).isEqualTo(values);
    }

    /**
     * Verifies that a value nobody can inspect is never passed on.
     *
     * Given: an object without a rule, a value nested too deeply and a map that fails while it is read.
     * Expect: masks instead of the original values.
     */
    @Test
    @DisplayName("masks values that cannot be inspected")
    void shouldMaskValuesThatCannotBeInspected() {
        // Arrange
        Object nested = "secret";
        for (int depth = 0; depth < 40; depth++) {
            nested = List.of(nested);
        }
        Iterable<Object> broken = () -> {
            throw new IllegalStateException("unreadable");
        };

        // Act + Assert
        assertThat(Redaction.field("value", new StringBuilder[] { new StringBuilder("secret") })).isEqualTo(
            "[masked:undeclared]"
        );
        assertThat(Objects.requireNonNull(Redaction.field("value", nested)).toString())
            .contains("[masked:undeclared]")
            .doesNotContain("secret");
        assertThat(Redaction.field("value", broken)).isEqualTo("[masked:error]");
    }

    /**
     * Verifies that masking copies the value, because the caller still uses the original.
     *
     * Given: a map with an email address inside a list.
     * Expect: a masked copy and an unchanged original.
     */
    @Test
    @DisplayName("does not change the original value")
    void shouldNotChangeOriginal() {
        List<Object> notes = new ArrayList<>(List.of("a@example.com"));

        Object masked = Redaction.field("details", Map.of("notes", notes));

        assertThat(masked).isEqualTo(Map.of("notes", List.of("[masked:email]")));
        assertThat(notes).containsExactly("a@example.com");
    }
}
