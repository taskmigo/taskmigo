package io.taskmigo.query;

import io.taskmigo.language.EmbeddedLanguageException;
import io.taskmigo.language.LanguageDiagnostic;
import io.taskmigo.query.model.QueryExpression;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Projects the compiler's validated predicate and effective field capabilities for an editor.
final class FilterAssistance {

    private static final int MAX_COMPLETIONS = 30;

    private FilterAssistance() {}

    static List<FilterAnalysis.Field> fields(QuerySchemaView schema, QueryFieldContext context) {
        return schema
            .fields(context)
            .stream()
            .sorted(Comparator.comparing(field -> field.path().text()))
            .map(FilterAssistance::field)
            .toList();
    }

    private static FilterAnalysis.Field field(QueryFieldDescriptor descriptor) {
        String path = descriptor.path().text();
        Class<?> type = descriptor.type().rawType();
        List<String> operators = descriptor
            .operators()
            .stream()
            .filter(operator -> operator != QueryOperator.AND && operator != QueryOperator.OR)
            .sorted()
            .map(FilterAssistance::symbol)
            .toList();
        return new FilterAnalysis.Field(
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

    static List<FilterAnalysis.Completion> complete(
        String source,
        int cursor,
        List<FilterAnalysis.Field> fields,
        boolean valid
    ) {
        if (cursor < 0 || cursor > source.length()) {
            return List.of();
        }
        String context = maskLiterals(source.substring(0, cursor));
        List<FilterAnalysis.Completion> candidates = new ArrayList<>();
        int referenceStart = referenceStart(context, cursor);
        if (referenceStart >= 0) {
            String prefix = context.substring(referenceStart + "object.".length());
            int end = identifierEnd(source, cursor);
            for (FilterAnalysis.Field field : fields) {
                if (field.path().startsWith(prefix)) {
                    candidates.add(
                        new FilterAnalysis.Completion(
                            field.reference(),
                            field.valueType(),
                            field.reference(),
                            referenceStart,
                            end
                        )
                    );
                }
            }
        }
        completeOperators(source, cursor, context, fields, candidates);
        String stripped = context.stripTrailing();
        if (stripped.isEmpty() || stripped.endsWith("&&") || stripped.endsWith("||") || stripped.endsWith("(")) {
            for (FilterAnalysis.Field field : fields) {
                candidates.add(
                    new FilterAnalysis.Completion(
                        field.reference(),
                        field.valueType(),
                        field.reference(),
                        cursor,
                        cursor
                    )
                );
            }
            candidates.add(new FilterAnalysis.Completion("true", "Match all", "true", cursor, cursor));
            candidates.add(new FilterAnalysis.Completion("false", "Match none", "false", cursor, cursor));
        }
        if (valid && cursor == source.length() && !source.isBlank()) {
            // A newline safely separates a logical operator from a trailing line comment.
            candidates.add(new FilterAnalysis.Completion("&&", "Match all", "\n&& ", cursor, cursor));
            candidates.add(new FilterAnalysis.Completion("||", "Match any", "\n|| ", cursor, cursor));
        }
        return candidates.stream().limit(MAX_COMPLETIONS).toList();
    }

    private static void completeOperators(
        String source,
        int cursor,
        String context,
        List<FilterAnalysis.Field> fields,
        List<FilterAnalysis.Completion> candidates
    ) {
        int operatorStart = cursor;
        while (operatorStart > 0 && isOperatorCharacter(context.charAt(operatorStart - 1))) {
            operatorStart--;
        }
        int referenceEnd = operatorStart;
        while (referenceEnd > 0 && isAsciiWhitespace(context.charAt(referenceEnd - 1))) {
            referenceEnd--;
        }
        int start = referenceStart(context, referenceEnd);
        int fieldStart = start + "object.".length();
        if (start < 0 || fieldStart >= referenceEnd || !isIdentifierStart(context.charAt(fieldStart))) {
            return;
        }
        String reference = context.substring(start, referenceEnd);
        String partial = context.substring(operatorStart, cursor);
        String separator = Character.isWhitespace(source.charAt(operatorStart - 1)) ? "" : " ";
        for (FilterAnalysis.Field field : fields) {
            if (!field.reference().equals(reference)) {
                continue;
            }
            for (String symbol : field.operators()) {
                if (symbol.equals("contains")) {
                    if (partial.isEmpty()) {
                        candidates.add(
                            new FilterAnalysis.Completion(
                                "contains",
                                "Text containment",
                                "contains(" + field.reference() + ", \"\")",
                                start,
                                cursor
                            )
                        );
                    }
                } else if (symbol.startsWith(partial)) {
                    candidates.add(
                        new FilterAnalysis.Completion(
                            symbol,
                            field.valueType(),
                            separator + symbol + " ",
                            operatorStart,
                            cursor
                        )
                    );
                }
            }
            return;
        }
    }

    // Scan the bounded suffix once, preserving the ASCII identifier boundary of the language.
    private static int referenceStart(String context, int end) {
        int start = end;
        while (start > 0) {
            char character = context.charAt(start - 1);
            if (character != '.' && !isIdentifierStart(character) && !(character >= '0' && character <= '9')) {
                break;
            }
            start--;
        }
        for (int index = start; index + "object.".length() <= end; index++) {
            if (context.startsWith("object.", index) && (index == start || context.charAt(index - 1) == '.')) {
                return index;
            }
        }
        return -1;
    }

    private static boolean isIdentifierStart(char character) {
        return character == '_' || (character >= 'A' && character <= 'Z') || (character >= 'a' && character <= 'z');
    }

    private static boolean isOperatorCharacter(char character) {
        return character == '=' || character == '!' || character == '<' || character == '>';
    }

    private static boolean isAsciiWhitespace(char character) {
        return character == ' ' || (character >= '\t' && character <= '\r');
    }

    // This bounded lexical masking is only for completion suggestions, never for validation.
    private static String maskLiterals(String source) {
        StringBuilder masked = new StringBuilder(source);
        int index = 0;
        while (index < source.length()) {
            int start = index;
            char character = source.charAt(index);
            if (character == '"') {
                index++;
                while (index < source.length()) {
                    char next = source.charAt(index);
                    index++;
                    if (next == '\\' && index < source.length()) {
                        index++;
                    } else if (next == '"') {
                        break;
                    }
                }
            } else if (source.startsWith("//", index)) {
                index += 2;
                while (index < source.length() && source.charAt(index) != '\r' && source.charAt(index) != '\n') {
                    index++;
                }
            } else if (source.startsWith("/*", index)) {
                int end = source.indexOf("*/", index + 2);
                index = end < 0 ? source.length() : end + 2;
            } else {
                index++;
                continue;
            }
            for (int cursor = start; cursor < index; cursor++) {
                masked.setCharAt(cursor, (char) 0);
            }
        }
        return masked.toString();
    }

    private static int identifierEnd(String source, int cursor) {
        int end = cursor;
        while (end < source.length()) {
            char character = source.charAt(end);
            if (!Character.isLetterOrDigit(character) && character != '_' && character != '.') {
                break;
            }
            end++;
        }
        return end;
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
