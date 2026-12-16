package io.taskmigo.query;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Collection;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class FilterByCompilerTest {

    private final QuerySchemaView schema = schema(
        "test.customers.list",
        List.of(
            new QueryFieldDescriptor(
                QueryPath.of("name"),
                TypeDescriptor.of(String.class),
                false,
                Set.of(QueryOperator.EQ)
            )
        )
    );

    /**
     * Verifies that a missing client filter is represented by the logical identity predicate.
     *
     * Given: a Query Schema and a null filterBy value.
     * Expect: compilation returns a predicate that is always true.
     */
    @Test
    @DisplayName("should return an always-true predicate when filterBy is absent")
    void shouldReturnAlwaysTrueWhenFilterByIsAbsent() {
        // Arrange
        FilterByCompiler compiler = new FilterByCompiler();

        // Act
        QueryPredicate<?> result = compiler.compile(this.schema, null);

        // Assert
        assertThat(result.isAlwaysTrue()).isTrue();
    }

    /**
     * Verifies that a registered API path compiles as a Boolean logical predicate.
     *
     * Given: the registered path `name` and a valid equality expression.
     * Expect: compilation succeeds and the result is not an unconditional predicate.
     */
    @Test
    @DisplayName("should compile a registered path when filterBy is boolean")
    void shouldCompileRegisteredPathWhenFilterByIsBoolean() {
        // Arrange
        FilterByCompiler compiler = new FilterByCompiler();

        // Act
        QueryPredicate<?> result = compiler.compile(this.schema, "object.name == \"Phong\"");

        // Assert
        assertThat(result.isAlwaysTrue()).isFalse();
        assertThat(result.isAlwaysFalse()).isFalse();
    }

    /**
     * Verifies that persistence-only names cannot enter the logical query surface.
     *
     * Given: a filter referencing `object.email` while only `name` is registered.
     * Expect: the compiler reports invalid filter input.
     */
    @Test
    @DisplayName("should reject an unregistered path when filterBy references persistence data")
    void shouldRejectUnregisteredPathWhenFilterByReferencesPersistenceData() {
        // Arrange
        FilterByCompiler compiler = new FilterByCompiler();

        // Act + Assert
        assertThatThrownBy(() -> compiler.compile(this.schema, "object.email == \"a@example.com\"")).isInstanceOf(
            FilterByException.class
        );
    }

    /**
     * Verifies that logical operators compose fields without requiring a logical operator on each scalar field.
     *
     * Given: two registered scalar fields joined by `&&`.
     * Expect: compilation succeeds as a non-constant Boolean Query Predicate.
     */
    @Test
    @DisplayName("should compile a compound filter when scalar fields are combined")
    void shouldCompileCompoundFilterWhenScalarFieldsAreCombined() {
        // Arrange
        QuerySchemaView compoundSchema = schema(
            "test.customers.compound",
            List.of(
                new QueryFieldDescriptor(
                    QueryPath.of("name"),
                    TypeDescriptor.of(String.class),
                    false,
                    Set.of(QueryOperator.EQ)
                ),
                new QueryFieldDescriptor(
                    QueryPath.of("email"),
                    TypeDescriptor.of(String.class),
                    false,
                    Set.of(QueryOperator.EQ)
                )
            )
        );

        // Act
        QueryPredicate<?> result = new FilterByCompiler().compile(
            compoundSchema,
            "object.name == \"Phong\" && object.email == \"p@example.com\""
        );

        // Assert
        assertThat(result.isAlwaysTrue()).isFalse();
        assertThat(result.isAlwaysFalse()).isFalse();
    }

    /**
     * Verifies that nested Statement fields are addressed by their public API paths.
     *
     * Given: a schema exposing `target.api.method` and `target.api.path`.
     * Expect: the composed path compiles while persistence-shaped `object.method` is rejected.
     */
    @Test
    @DisplayName("should use API-visible nested paths for Statement filtering")
    void shouldCompileApiVisibleStatementPathWhenFilterReferencesTarget() {
        // Arrange
        QuerySchemaView statementSchema = schema(
            "test.statements.list",
            List.of(
                new QueryFieldDescriptor(
                    QueryPath.parse("target.api.method"),
                    TypeDescriptor.of(String.class),
                    false,
                    Set.of(QueryOperator.EQ)
                ),
                new QueryFieldDescriptor(
                    QueryPath.parse("target.api.path"),
                    TypeDescriptor.of(String.class),
                    false,
                    Set.of(QueryOperator.EQ)
                )
            )
        );

        // Act
        QueryPredicate<?> result = new FilterByCompiler().compile(
            statementSchema,
            "object.target.api.method == \"GET\""
        );

        // Assert
        assertThat(result.isAlwaysTrue()).isFalse();
        assertThatThrownBy(() ->
            new FilterByCompiler().compile(statementSchema, "object.method == \"GET\"")
        ).isInstanceOf(FilterByException.class);
    }

    /**
     * Verifies that operation-schema identity changes when the exposed field contract changes.
     *
     * Given: two schemas with the same operation name but different nullability contracts.
     * Expect: compiled predicates carry distinct schema identities.
     */
    @Test
    @DisplayName("should produce different predicate identities when schema contracts differ")
    void shouldProduceDifferentPredicateIdentitiesWhenSchemaContractsDiffer() {
        // Arrange
        QueryPredicate<?> left = new FilterByCompiler().compile(this.schema, "object.name == \"Phong\"");
        QuerySchemaView incompatible = schema(
            "test.customers.list",
            List.of(
                new QueryFieldDescriptor(
                    QueryPath.of("name"),
                    TypeDescriptor.of(String.class),
                    true,
                    Set.of(QueryOperator.EQ)
                )
            )
        );
        QueryPredicate<?> right = new FilterByCompiler().compile(incompatible, "object.name == \"Phong\"");

        // Act
        String leftIdentity = QueryPredicateFactory.schemaIdentity(left);
        String rightIdentity = QueryPredicateFactory.schemaIdentity(right);

        // Assert
        assertThat(leftIdentity).isNotEqualTo(rightIdentity);
    }

    @Test
    @DisplayName("uses the same compiler and effective schema for query analysis and execution")
    void shouldAnalyzeAgainstTheExecutionSchema() {
        // Arrange
        var fields = List.of(
            new QueryFieldDescriptor(
                QueryPath.of("score"),
                TypeDescriptor.of(Integer.class),
                true,
                Set.of(QueryOperator.EQ, QueryOperator.GTE),
                true
            ),
            new QueryFieldDescriptor(
                QueryPath.of("flag"),
                TypeDescriptor.of(Boolean.class),
                true,
                Set.of(QueryOperator.EQ),
                false
            )
        );
        var schema = schema("tickets.list", fields);
        var compiler = new FilterByCompiler();
        var context = QueryFieldContext.empty();

        // Act
        String valid = "object.score >= 5 && (object.flag == false || object.score == 0)";
        var result = compiler.analyze(schema, context, valid, valid.length());

        // Assert
        assertThat(result.valid()).isTrue();
        assertThat(result.diagnostics()).isEmpty();
        assertThat(result.tree()).isNotNull();
        assertThat(result.tree().kind()).isEqualTo("AND");
        assertThat(result.tree().children()).hasSize(2);
        assertThat(result.tree().children().getLast().kind()).isEqualTo("OR");
        assertThat(result.fields()).extracting(FilterAnalysis.Field::path).containsExactly("flag", "score");
        assertThat(result.fields().getLast().operators()).containsExactly("==", ">=");
        assertThat(result.completions()).extracting(FilterAnalysis.Completion::label).contains("&&", "||");
        assertThat(compiler.compile(schema, context, valid)).isNotNull();

        for (String invalid : List.of("object.unknown == 1", "object.score >= \"five\"", "object.flag >= true", "(")) {
            var rejected = compiler.analyze(schema, context, invalid, invalid.length());
            assertThat(rejected.valid()).isFalse();
            assertThat(rejected.tree()).isNull();
            assertThat(rejected.diagnostics()).isNotEmpty();
            assertThatThrownBy(() -> compiler.compile(schema, context, invalid)).isInstanceOf(FilterByException.class);
        }
    }

    @Test
    @DisplayName("offers only field-supported completions at the requested cursor")
    void shouldCompleteFieldAndOperatorsWithoutAcceptingIncompleteExpressions() {
        // Arrange
        var schema = schema(
            "tickets.list",
            List.of(
                new QueryFieldDescriptor(
                    QueryPath.of("score"),
                    TypeDescriptor.of(Integer.class),
                    true,
                    Set.of(QueryOperator.EQ, QueryOperator.GTE),
                    true
                )
            )
        );
        var compiler = new FilterByCompiler();
        var context = QueryFieldContext.empty();

        // Act + Assert
        var prefix = compiler.analyze(schema, context, "object.sc", 9);
        assertThat(prefix.valid()).isFalse();
        assertThat(prefix.completions()).containsExactly(
            new FilterAnalysis.Completion("object.score", "NUMBER", "object.score", 0, 9)
        );
        String field = "object.score ";
        var operators = compiler.analyze(schema, context, field, field.length());
        assertThat(operators.valid()).isFalse();
        assertThat(operators.completions()).extracting(FilterAnalysis.Completion::label).containsExactly("==", ">=");
        String quoted = "\"object.sc";
        assertThat(compiler.analyze(schema, context, quoted, quoted.length()).completions()).isEmpty();
        String comment = "// object.sc";
        assertThat(compiler.analyze(schema, context, comment, comment.length()).completions()).isEmpty();
        String otherRoot = "notobject.sc";
        assertThat(compiler.analyze(schema, context, otherRoot, otherRoot.length()).completions()).isEmpty();
        String partialOperator = "object.score >";
        assertThat(
            compiler.analyze(schema, context, partialOperator, partialOperator.length()).completions()
        ).containsExactly(new FilterAnalysis.Completion(">=", "NUMBER", ">= ", 13, 14));
    }

    @Test
    @DisplayName("reports diagnostic columns in editor UTF-16 units")
    void shouldLocateDiagnosticAfterSupplementaryCharacter() {
        var schema = schema("tickets.list", List.of());
        String source = "/*🐱*/ object.unknown == 1";
        var result = new FilterByCompiler().analyze(schema, QueryFieldContext.empty(), source, source.length());

        assertThat(result.valid()).isFalse();
        var span = result.diagnostics().getFirst().span();
        assertThat(span).isNotNull();
        assertThat(span.startColumn()).isEqualTo(source.indexOf("object"));
    }

    private static QuerySchemaView schema(String operation, Collection<QueryFieldDescriptor> fields) {
        List<QueryFieldDescriptor> declared = List.copyOf(fields);
        return new QuerySchemaView() {
            @Override
            public String operation() {
                return operation;
            }

            @Override
            public Collection<QueryFieldDescriptor> fields(QueryFieldContext context) {
                return declared;
            }
        };
    }
}
