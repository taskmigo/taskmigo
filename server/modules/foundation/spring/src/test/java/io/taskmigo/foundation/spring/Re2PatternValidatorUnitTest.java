package io.taskmigo.foundation.spring;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import jakarta.validation.Validation;
import jakarta.validation.ValidationException;
import jakarta.validation.Validator;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.util.Objects;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.boot.validation.autoconfigure.ValidationAutoConfiguration;

@Tag("feature/platform")
class Re2PatternValidatorUnitTest {

    /**
     * Verifies that Jakarta's default bootstrap uses the replacement rather than the built-in engine.
     *
     * Given: a standard Pattern constraint with a custom message and a separate required field.
     * Expect: the mapping exposes only Re2PatternValidator, matches the whole input, keeps null
     * semantics and the existing message, and leaves NotNull validation unchanged.
     */
    @Test
    @DisplayName("should use RE2/J when the standard Jakarta Pattern is validated")
    void shouldUseRe2WhenStandardPatternIsValidated() {
        // Arrange
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            var validator = factory.getValidator();
            var descriptor = validator.getConstraintsForClass(Value.class).getConstraintsForProperty("code");

            // Act + Assert
            assertThat(descriptor).isNotNull();
            assertThat(Objects.requireNonNull(descriptor).getConstraintDescriptors())
                .singleElement()
                .satisfies(constraint ->
                    assertThat(constraint.getConstraintValidatorClasses())
                        .extracting(Class::getName)
                        .containsExactly(Re2PatternValidator.class.getName())
                );
            assertThat(validator.validate(new Value("abc", "required"))).isEmpty();
            assertThat(validator.validate(new Value(null, "required"))).isEmpty();
            assertThat(validator.validate(new Value("abc1", "required")))
                .singleElement()
                .satisfies(violation -> assertThat(violation.getMessage()).isEqualTo("invalid code"));
            assertThat(validator.validate(new Value("abc", null))).hasSize(1);
        }
    }

    /**
     * Verifies that a backtracking-shaped expression remains safe on long nonmatching input.
     *
     * Given: a nested repetition and a long string ending in a nonmatching character.
     * Expect: normal constraint rejection without falling back to the Java regex engine.
     */
    @Test
    @DisplayName("should reject long nonmatching input with the RE2/J engine")
    void shouldRejectLongInputWhenNestedRepetitionDoesNotMatch() {
        // Arrange
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            var validator = factory.getValidator();
            var descriptor = Objects.requireNonNull(
                validator.getConstraintsForClass(Nested.class).getConstraintsForProperty("value")
            );
            String value = "a".repeat(100_000) + "!";

            // Act + Assert
            assertThat(descriptor.getConstraintDescriptors())
                .singleElement()
                .satisfies(constraint ->
                    assertThat(constraint.getConstraintValidatorClasses())
                        .extracting(Class::getName)
                        .containsExactly(Re2PatternValidator.class.getName())
                );
            assertThat(validator.validate(new Nested(value))).hasSize(1);
        }
    }

    /**
     * Verifies that unsupported syntax and flags do not silently select a different regex engine.
     *
     * Given: a Java-only lookahead, an unsupported COMMENTS flag, and supported RE2/J flags.
     * Expect: unsupported declarations fail and supported flags retain RE2/J matching behavior.
     */
    @Test
    @DisplayName("should fail closed when the Pattern declaration is unsupported")
    void shouldFailClosedWhenPatternDeclarationIsUnsupported() {
        // Arrange
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            var validator = factory.getValidator();

            // Act + Assert
            assertThatThrownBy(() -> validator.validate(new UnsupportedSyntax("a"))).isInstanceOf(
                ValidationException.class
            );
            assertThatThrownBy(() -> validator.validate(new UnsupportedFlag("a"))).isInstanceOf(
                ValidationException.class
            );
            assertThat(validator.validate(new SupportedFlags("A\nb"))).isEmpty();
        }
    }

    /**
     * Verifies that the Spring Boot-managed validator honors the same replacement as default Jakarta bootstrap.
     *
     * Given: the normal Spring Boot validation auto-configuration and the shared mapping.
     * Expect: its Validator exposes the RE2/J implementation and validates the standard annotation.
     */
    @Test
    @DisplayName("should use the replacement when Spring Boot creates the validator")
    void shouldUseRe2WhenSpringBootCreatesTheValidator() {
        // Arrange
        var context = new ApplicationContextRunner().withConfiguration(
            AutoConfigurations.of(ValidationAutoConfiguration.class)
        );

        // Act + Assert
        context.run(application -> {
            assertThat(application).hasSingleBean(Validator.class);
            Validator validator = application.getBean(Validator.class);
            var descriptor = Objects.requireNonNull(
                validator.getConstraintsForClass(Value.class).getConstraintsForProperty("code")
            );
            assertThat(descriptor.getConstraintDescriptors())
                .singleElement()
                .satisfies(constraint ->
                    assertThat(constraint.getConstraintValidatorClasses())
                        .extracting(Class::getName)
                        .containsExactly(Re2PatternValidator.class.getName())
                );
            assertThat(validator.validate(new Value("abc1", "required"))).hasSize(1);
        });
    }

    private record Value(
        @Pattern(regexp = "[a-z]+", message = "invalid code") @Nullable String code,
        @NotNull @Nullable String required
    ) {}

    private record Nested(@Pattern(regexp = "(a+)+") String value) {}

    private record UnsupportedSyntax(@Pattern(regexp = "a(?=b)") String value) {}

    private record UnsupportedFlag(@Pattern(regexp = "a", flags = Pattern.Flag.COMMENTS) String value) {}

    private record SupportedFlags(
        @Pattern(regexp = "a.b", flags = { Pattern.Flag.CASE_INSENSITIVE, Pattern.Flag.DOTALL }) String value
    ) {}
}
