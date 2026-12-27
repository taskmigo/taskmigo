package io.taskmigo.language;

import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;

/// Finds which constant texts a source looks for in the lists that functions return.
final class SoughtTexts {

    private final Set<String> functions;
    private final Set<String> texts = new HashSet<>();
    private boolean certain = true;

    private SoughtTexts(Set<String> functions) {
        this.functions = functions;
    }

    /// Returns the texts, or nothing when the source uses an answer in any other way than `"text" in function(...)`.
    static Optional<Set<String>> of(SemanticAst.Expression expression, Set<String> functions) {
        SoughtTexts sought = new SoughtTexts(functions);
        sought.visit(expression);
        return sought.certain ? Optional.of(Set.copyOf(sought.texts)) : Optional.empty();
    }

    private void visit(SemanticAst.Expression expression) {
        if (
            expression instanceof SemanticAst.Binary(var operator, var left, var right, _, _, _) &&
            operator == SemanticAst.BinaryOperator.IN &&
            left instanceof SemanticAst.Literal(String text, _, _, _) &&
            right instanceof SemanticAst.Call call &&
            this.functions.contains(call.name())
        ) {
            this.texts.add(text);
            call.arguments().forEach(this::visit);
            return;
        }
        if (expression instanceof SemanticAst.Call call && this.functions.contains(call.name())) {
            this.certain = false;
        }
        parts(expression).forEach(this::visit);
    }

    private static List<SemanticAst.Expression> parts(SemanticAst.Expression expression) {
        return switch (expression) {
            case SemanticAst.Literal _, SemanticAst.Reference _ -> List.of();
            case SemanticAst.ListLiteral list -> list.values();
            case SemanticAst.Unary unary -> List.of(unary.operand());
            case SemanticAst.Binary binary -> List.of(binary.left(), binary.right());
            case SemanticAst.Conditional conditional -> List.of(
                conditional.condition(),
                conditional.whenTrue(),
                conditional.whenFalse()
            );
            case SemanticAst.Quantifier quantifier -> List.of(quantifier.collection(), quantifier.predicate());
            case SemanticAst.Length length -> List.of(length.operand());
            case SemanticAst.Call call -> call.arguments();
        };
    }
}
