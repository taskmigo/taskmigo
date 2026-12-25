package io.taskmigo.language;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.function.Consumer;

/// Derives concrete runtime roots and the paths read below them from the final folded Semantic AST.
final class RequiredRoots {

    private RequiredRoots() {}

    static Set<String> from(SemanticAst.Expression expression) {
        LinkedHashSet<String> roots = new LinkedHashSet<>();
        visit(expression, reference -> {
            if (!reference.symbolic() && !reference.root().equals("__lambda__")) {
                roots.add(reference.root());
            }
        });
        return Set.copyOf(roots);
    }

    static Set<List<String>> pathsBelow(String root, SemanticAst.Expression expression) {
        LinkedHashSet<List<String>> paths = new LinkedHashSet<>();
        visit(expression, reference -> {
            if (reference.root().equals(root)) {
                paths.add(reference.path());
            }
        });
        return Set.copyOf(paths);
    }

    private static void visit(SemanticAst.Expression expression, Consumer<SemanticAst.Reference> references) {
        switch (expression) {
            case SemanticAst.Literal _ -> {
            }
            case SemanticAst.Reference reference -> references.accept(reference);
            case SemanticAst.ListLiteral list -> list.values().forEach(value -> visit(value, references));
            case SemanticAst.Unary unary -> visit(unary.operand(), references);
            case SemanticAst.Binary binary -> {
                visit(binary.left(), references);
                visit(binary.right(), references);
            }
            case SemanticAst.Conditional conditional -> {
                visit(conditional.condition(), references);
                visit(conditional.whenTrue(), references);
                visit(conditional.whenFalse(), references);
            }
            case SemanticAst.Quantifier quantifier -> {
                visit(quantifier.collection(), references);
                visit(quantifier.predicate(), references);
            }
            case SemanticAst.Length length -> visit(length.operand(), references);
            case SemanticAst.Call call -> call.arguments().forEach(argument -> visit(argument, references));
        }
    }
}
