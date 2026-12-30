package io.taskmigo.language;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

@Tag("feature/access")
@Tag("feature/search")
class FunctionCallLanguageUnitTest {

    private static final LanguageType STRINGS = new LanguageType.ListType(LanguageType.Scalar.STRING);
    private static final EnvironmentSchema SCHEMA = new EnvironmentSchema(
        "functions",
        Map.of(
            "request",
            new EnvironmentSchema.Root(
                new EnvironmentSchema.Field(LanguageType.Scalar.STRING, false, false),
                Map.of(
                    "id",
                    new EnvironmentSchema.Field(LanguageType.Scalar.STRING, false, false),
                    "body",
                    new EnvironmentSchema.Field(new LanguageType.StructuredType("body", Map.of()), true, false, STRINGS)
                )
            )
        ),
        Map.of(
            "upper",
            new EnvironmentSchema.Function(List.of(new EnvironmentSchema.Field(STRINGS, true, false)), STRINGS)
        )
    );

    private final LanguageCompiler compiler = new LanguageCompiler();

    /// Verifies that a condition can use the answer of a declared function like any other value.
    /// Given: a function that writes texts in capitals, called with a list literal, a list of the request and null.
    /// Expect: the condition uses each answer, and the names of the lists it reads are known.
    @Test
    @DisplayName("evaluates calls of declared functions")
    void shouldEvaluateCallsWhenEnvironmentDeclaresFunction() {
        CompiledSource source = this.compile(
            """
            const own = upper([request.id]);
            return "A" in own && "B" in upper(request.body.names) && !("B" in upper(request.body.absent));
            """
        );

        Object result = source.evaluate(roots("a", List.of("b")), FunctionCallLanguageUnitTest::upper);

        assertThat(result).isEqualTo(true);
        assertThat(source.pathsBelow("request")).containsExactlyInAnyOrder(
            List.of("id"),
            List.of("body", "names"),
            List.of("body", "absent")
        );
    }

    /// Verifies that a call behind a decided operand never runs.
    /// Given: an `&&` whose left side is false and a function that always fails.
    /// Expect: the result is false.
    @Test
    @DisplayName("skips a call that cannot change the result")
    void shouldSkipCallWhenLeftOperandDecides() {
        CompiledSource source = this.compile("return request.id == \"x\" && \"A\" in upper([request.id]);");

        Object result = source.evaluate(roots("a", null), FunctionCalls.NONE);

        assertThat(result).isEqualTo(false);
    }

    /// Verifies that wrong calls are found before anything runs.
    /// Given: an unknown name, a missing argument and an argument of another type.
    /// Expect: compilation fails and says why.
    @ParameterizedTest
    @CsvSource(
        delimiter = '|',
        textBlock = """
        return "A" in lower([request.id]);  | unknown function: lower
        return "A" in upper();              | upper requires 1 argument(s)
        return "A" in upper(request.id);    | upper has an incompatible argument
        return upper([request.id]) == "A";  | equality requires matching types
        """
    )
    @DisplayName("rejects calls that do not match the declaration")
    void shouldRejectCallWhenItDoesNotMatchDeclaration(String policy, String message) {
        assertThatThrownBy(() -> this.compile(policy))
            .isInstanceOf(EmbeddedLanguageException.class)
            .hasMessageContaining(message);
    }

    /// Verifies that an answer is checked and a failure stops the evaluation.
    /// Given: a function that answers with a number, and an evaluation without functions.
    /// Expect: both fail instead of giving a result.
    @Test
    @DisplayName("fails when a function gives no usable answer")
    void shouldFailWhenAnswerIsUnusable() {
        CompiledSource source = this.compile("return \"A\" in upper([request.id]);");

        assertThatThrownBy(() -> source.evaluate(roots("a", null), (_, _) -> List.of(1)))
            .isInstanceOf(EmbeddedLanguageException.class)
            .hasMessageContaining("incompatible type");
        assertThatThrownBy(() -> source.evaluate(roots("a", null)))
            .isInstanceOf(EmbeddedLanguageException.class)
            .hasMessageContaining("function is not available");
    }

    /// Verifies that a consumer learns which answers of a function matter to a condition.
    /// Given: conditions that look for constant texts, directly, through a constant or written with an escape, and ones
    /// that use the answer in another way.
    /// Expect: the texts of the first kind, and none for the second kind, because any answer may matter.
    @ParameterizedTest
    @CsvSource(
        delimiter = '~',
        nullValues = "any",
        textBlock = """
        return request.id == "x";                                                    ~ ''
        return "A" in upper([request.id]);                                           ~ A
        return !("A" in upper([request.id])) && request.id != "x";                   ~ A
        const text = "A"; const found = text in upper([request.id]); return found;   ~ A
        return "\\u0041" in upper([request.id]) || "B" in upper(["b"]);              ~ A B
        return "A" in upper(upper([request.id]));                                    ~ any
        return upper([request.id]) == ["A"];                                         ~ any
        return request.id in upper([request.id]);                                    ~ any
        return "A" in upper([request.id]) || request.id in upper(["x"]);             ~ any
        return any(upper([request.id]), text => text == "A");                        ~ any
        """
    )
    @DisplayName("knows which texts a condition looks for")
    void shouldFindSoughtTextsWhenConditionLooksForConstants(String policy, @Nullable String texts) {
        Optional<Set<String>> sought = this.compile(policy).textsSoughtIn(Set.of("upper"));

        if (texts == null) {
            assertThat(sought).isEmpty();
        } else {
            assertThat(sought).contains(texts.isEmpty() ? Set.of() : Set.of(texts.split(" ")));
        }
    }

    private CompiledSource compile(String policy) {
        return this.compiler.compile(policy, SCHEMA, CompilationProfile.program());
    }

    private static Map<String, ?> roots(String id, @Nullable List<String> names) {
        Map<String, @Nullable Object> body = new HashMap<>(Collections.singletonMap("absent", null));
        body.put("names", names);
        return Map.of("request", Map.of("id", id, "body", body));
    }

    private static Object upper(String name, List<@Nullable Object> arguments) {
        return arguments.getFirst() instanceof List<?> texts
            ? texts
                  .stream()
                  .map(text -> String.valueOf(text).toUpperCase(Locale.ROOT))
                  .toList()
            : List.of();
    }
}
