package io.taskmigo.query;

import io.taskmigo.language.EmbeddedLanguageException;
import io.taskmigo.language.LanguageDiagnostic;
import io.taskmigo.query.model.QueryExpression;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Projects the compiler's validated predicate and effective field capabilities for an editor.
final class FilterAssistance {

    private FilterAssistance() {}

    static String revision(QuerySchemaView schema, QueryFieldContext context) {
        try {
            byte[] identity = schema.identity(context).getBytes(StandardCharsets.UTF_8);
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(identity));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is required for query schema revisions", exception);
        }
    }

    static List<QueryLanguageSchema.Field> fields(QuerySchemaView schema, QueryFieldContext context) {
        return schema
            .fields(context)
            .stream()
            .sorted(Comparator.comparing(field -> field.path().text()))
            .map(FilterAssistance::field)
            .toList();
    }

    private static QueryLanguageSchema.Field field(QueryFieldDescriptor descriptor) {
        String path = descriptor.path().text();
        Class<?> type = descriptor.type().rawType();
        List<String> operators = descriptor
            .operators()
            .stream()
            .filter(operator -> operator != QueryOperator.AND && operator != QueryOperator.OR)
            .sorted()
            .map(FilterAssistance::symbol)
            .toList();
        return new QueryLanguageSchema.Field(
            path,
            "object." + path,
            valueType(type),
            descriptor.nullable(),
            descriptor.sortable(),
            operators
        );
    }

    private static String valueType(Class<?> type) {
        if (type == UUID.class) {
            return "UUID";
        }
        if (type == LocalDate.class) {
            return "DATE";
        }
        if (type == Instant.class) {
            return "DATETIME";
        }
        if (type == boolean.class || type == Boolean.class) {
            return "BOOLEAN";
        }
        if (type.isEnum()) {
            return "ENUM";
        }
        if (Number.class.isAssignableFrom(type) || (type.isPrimitive() && type != char.class)) {
            return "NUMBER";
        }
        return "STRING";
    }

    private static String symbol(QueryOperator operator) {
        return switch (operator) {
            case EQ -> "==";
            case NE -> "!=";
            case GT -> ">";
            case GTE -> ">=";
            case LT -> "<";
            case LTE -> "<=";
            case CONTAINS -> "contains";
            case AND -> "&&";
            case OR -> "||";
        };
    }

    static List<FilterAnalysis.Diagnostic> diagnostics(FilterByException failure, String source) {
        if (failure.getCause() instanceof EmbeddedLanguageException language) {
            return language
                .diagnostics()
                .stream()
                .map(diagnostic -> {
                    var span = diagnostic.span();
                    return new FilterAnalysis.Diagnostic(
                        diagnostic.category().name(),
                        diagnostic.message(),
                        editorSpan(source, span)
                    );
                })
                .toList();
        }
        String message = failure.getMessage();
        return List.of(
            new FilterAnalysis.Diagnostic("QueryError", message == null ? "Invalid filter expression" : message, null)
        );
    }

    private static FilterAnalysis.@Nullable Span editorSpan(String source, LanguageDiagnostic.SourceSpan span) {
        String[] lines = source.split("\\n", -1);
        if (
            span.startLine() < 1 ||
            span.endLine() < span.startLine() ||
            span.endLine() > lines.length ||
            span.startColumn() < 0 ||
            span.endColumn() < 0
        ) {
            return null;
        }
        // The compiler uses ANTLR code-point columns; the editor API uses UTF-16.
        int start = utf16Column(lines[span.startLine() - 1], span.startColumn());
        int end = utf16Column(lines[span.endLine() - 1], span.endColumn());
        if (span.startLine() == span.endLine() && start > end) {
            return null;
        }
        return new FilterAnalysis.Span(span.startLine(), start, span.endLine(), end);
    }

    private static int utf16Column(String line, int column) {
        return line.offsetByCodePoints(0, Math.min(column, line.codePointCount(0, line.length())));
    }

    static FilterAnalysis.@Nullable Node tree(QueryExpression expression) {
        return tree(expression, 0);
    }

    // Presentation depth is independent of compiler validity and the RPC payload limit.
    private static FilterAnalysis.@Nullable Node tree(QueryExpression expression, int depth) {
        if (depth > 10) {
            return null;
        }
        if (expression instanceof QueryExpression.Literal literal && literal.value() instanceof Boolean value) {
            return new FilterAnalysis.Node("CONDITION", value ? "Always matches" : "Never matches", List.of());
        }
        if (!(expression instanceof QueryExpression.Binary binary)) {
            return null;
        }
        if (
            binary.operator() == QueryExpression.BinaryOperator.AND ||
            binary.operator() == QueryExpression.BinaryOperator.OR
        ) {
            FilterAnalysis.Node left = tree(binary.left(), depth + 1);
            FilterAnalysis.Node right = tree(binary.right(), depth + 1);
            if (left == null || right == null) {
                return null;
            }
            String kind = binary.operator().name();
            List<FilterAnalysis.Node> children = new ArrayList<>();
            append(children, kind, left);
            append(children, kind, right);
            return new FilterAnalysis.Node(kind, kind, List.copyOf(children));
        }
        if (
            !(binary.left() instanceof QueryExpression.Reference reference) ||
            !(binary.right() instanceof QueryExpression.Literal literal)
        ) {
            return null;
        }
        String label = conditionLabel(binary, reference, literal);
        return label.isEmpty() ? null : new FilterAnalysis.Node("CONDITION", label, List.of());
    }

    private static String conditionLabel(
        QueryExpression.Binary binary,
        QueryExpression.Reference reference,
        QueryExpression.Literal literal
    ) {
        String field = reference.root() + "." + String.join(".", reference.path());
        String value = literal.value() instanceof String text ? "\"" + text + "\"" : String.valueOf(literal.value());
        return switch (binary.operator()) {
            case EQUAL -> field + " == " + value;
            case NOT_EQUAL -> field + " != " + value;
            case GREATER -> field + " > " + value;
            case GREATER_OR_EQUAL -> field + " >= " + value;
            case LESS -> field + " < " + value;
            case LESS_OR_EQUAL -> field + " <= " + value;
            case CONTAINS -> "contains(" + field + ", " + value + ")";
            default -> "";
        };
    }

    private static void append(List<FilterAnalysis.Node> children, String kind, FilterAnalysis.Node node) {
        if (node.kind().equals(kind)) {
            children.addAll(node.children());
        } else {
            children.add(node);
        }
    }
}
