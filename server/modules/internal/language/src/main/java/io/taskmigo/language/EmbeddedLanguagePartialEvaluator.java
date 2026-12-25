package io.taskmigo.language;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import org.jspecify.annotations.Nullable;

/// Partially evaluates Semantic AST using only the roots known to the consumer.
final class EmbeddedLanguagePartialEvaluator {

    PartialProgram partial(SemanticAst program, Map<String, ?> knownRoots) {
        Objects.requireNonNull(program);
        Objects.requireNonNull(knownRoots);
        for (String requiredRoot : program.requiredRoots()) {
            if (!knownRoots.containsKey(requiredRoot)) {
                throw new EmbeddedLanguageException(
                    new LanguageDiagnostic(
                        LanguageDiagnostic.Category.TypeError,
                        "program reference may not remain symbolic: " + requiredRoot,
                        program.expression().span()
                    )
                );
            }
        }
        EvaluationFrame frame = EvaluationFrame.of(knownRoots, program.rootSlotCount(), program.localSlotCount());
        SemanticAst.Expression residual = simplify(program.expression(), frame);
        if (residual instanceof SemanticAst.Literal literal) {
            if (!conforms(literal.value(), program)) {
                throw incompatible(residual.span());
            }
            return new PartialProgram.Concrete(literal.value(), program.resultType());
        }
        if (!residual.type().equals(program.resultType())) {
            throw incompatible(residual.span());
        }
        if (residual.nullable() && !program.resultNullable()) {
            throw incompatible(residual.span());
        }
        return new PartialProgram.Residual(residual);
    }

    private static SemanticAst.Expression simplify(SemanticAst.Expression expression, EvaluationFrame frame) {
        if (
            !frame.hasBindings() &&
            !expression.dependencies().isEmpty() &&
            !SemanticAst.dependsOnAny(expression, frame.rootNames())
        ) {
            return expression;
        }
        return switch (expression) {
            case SemanticAst.Literal literal -> literal;
            case SemanticAst.Reference reference when !frame.hasValue(reference) -> reference;
            case SemanticAst.Reference reference -> literal(frame.read(reference), reference.type(), reference.span());
            case SemanticAst.ListLiteral list -> list(list, frame);
            case SemanticAst.Unary unary -> unary(unary, frame);
            case SemanticAst.Binary binary -> binary(binary, frame);
            case SemanticAst.Conditional conditional -> conditional(conditional, frame);
            case SemanticAst.Quantifier quantifier -> quantifier(quantifier, frame);
            case SemanticAst.Length length -> length(length, frame);
            case SemanticAst.Call call -> call(call, frame);
        };
    }

    private static SemanticAst.Expression list(SemanticAst.ListLiteral expression, EvaluationFrame frame) {
        List<SemanticAst.Expression> values = new ArrayList<>(expression.values().size());
        boolean concrete = true;
        boolean changed = false;
        for (SemanticAst.Expression value : expression.values()) {
            SemanticAst.Expression simplified = simplify(value, frame);
            values.add(simplified);
            concrete = concrete && simplified instanceof SemanticAst.Literal;
            changed = changed || simplified != value;
        }
        if (concrete) {
            List<@Nullable Object> concreteValues = new ArrayList<>(values.size());
            for (SemanticAst.Expression value : values) {
                concreteValues.add(((SemanticAst.Literal) value).value());
            }
            return literal(Collections.unmodifiableList(concreteValues), expression.type(), expression.span());
        }
        if (!changed) {
            return expression;
        }
        return new SemanticAst.ListLiteral(
            values,
            expression.type(),
            SemanticAst.dependencies(values),
            expression.span()
        );
    }

    private static SemanticAst.Expression unary(SemanticAst.Unary expression, EvaluationFrame frame) {
        SemanticAst.Expression operand = simplify(expression.operand(), frame);
        if (operand instanceof SemanticAst.Literal literal) {
            return literal(
                EmbeddedLanguageEvaluator.compute(expression.operator(), literal.value()),
                expression.span()
            );
        }
        if (operand == expression.operand()) {
            return expression;
        }
        return new SemanticAst.Unary(
            expression.operator(),
            operand,
            expression.type(),
            operand.dependencies(),
            expression.span()
        );
    }

    private static SemanticAst.Expression binary(SemanticAst.Binary expression, EvaluationFrame frame) {
        SemanticAst.Expression left = simplify(expression.left(), frame);
        if (
            expression.operator() == SemanticAst.BinaryOperator.AND &&
            left instanceof SemanticAst.Literal literal &&
            literal.value() instanceof Boolean value
        ) {
            if (!value) {
                return literal(false, expression.span());
            }
            return simplify(expression.right(), frame);
        }
        if (
            expression.operator() == SemanticAst.BinaryOperator.OR &&
            left instanceof SemanticAst.Literal literal &&
            literal.value() instanceof Boolean value
        ) {
            if (value) {
                return literal(true, expression.span());
            }
            return simplify(expression.right(), frame);
        }
        SemanticAst.Expression right = simplify(expression.right(), frame);
        if (left instanceof SemanticAst.Literal l && right instanceof SemanticAst.Literal r) {
            return literal(
                EmbeddedLanguageEvaluator.compute(expression.operator(), l.value(), r.value()),
                expression.span()
            );
        }
        if (left == expression.left() && right == expression.right()) {
            return expression;
        }
        return new SemanticAst.Binary(
            expression.operator(),
            left,
            right,
            expression.type(),
            SemanticAst.dependencies(left, right),
            expression.span()
        );
    }

    private static SemanticAst.Expression conditional(SemanticAst.Conditional expression, EvaluationFrame frame) {
        SemanticAst.Expression condition = simplify(expression.condition(), frame);
        if (condition instanceof SemanticAst.Literal literal && literal.value() instanceof Boolean value) {
            return simplify(value ? expression.whenTrue() : expression.whenFalse(), frame);
        }
        SemanticAst.Expression whenTrue = simplify(expression.whenTrue(), frame);
        SemanticAst.Expression whenFalse = simplify(expression.whenFalse(), frame);
        if (
            condition == expression.condition() &&
            whenTrue == expression.whenTrue() &&
            whenFalse == expression.whenFalse()
        ) {
            return expression;
        }
        return new SemanticAst.Conditional(
            condition,
            whenTrue,
            whenFalse,
            expression.type(),
            SemanticAst.dependencies(condition, whenTrue, whenFalse),
            expression.span()
        );
    }

    private static SemanticAst.Expression quantifier(SemanticAst.Quantifier expression, EvaluationFrame frame) {
        SemanticAst.Expression collection = simplify(expression.collection(), frame);
        if (collection instanceof SemanticAst.Literal literal && literal.value() instanceof List<?> values) {
            boolean residual = false;
            for (Object element : values) {
                frame.push(expression.elementSlot(), expression.elementName(), element);
                SemanticAst.Expression predicate;
                try {
                    predicate = simplify(expression.predicate(), frame);
                } finally {
                    frame.pop(expression.elementSlot());
                }
                if (predicate instanceof SemanticAst.Literal result && result.value() instanceof Boolean matches) {
                    if (expression.operator() == SemanticAst.QuantifierOperator.ALL && !matches) {
                        return literal(false, expression.span());
                    }
                    if (expression.operator() == SemanticAst.QuantifierOperator.ANY && matches) {
                        return literal(true, expression.span());
                    }
                    if (expression.operator() == SemanticAst.QuantifierOperator.NONE && matches) {
                        return literal(false, expression.span());
                    }
                } else {
                    residual = true;
                }
            }
            if (!residual) {
                return literal(expression.operator() != SemanticAst.QuantifierOperator.ANY, expression.span());
            }
        }
        SemanticAst.Expression predicate = simplify(expression.predicate(), frame);
        if (collection == expression.collection() && predicate == expression.predicate()) {
            return expression;
        }
        return new SemanticAst.Quantifier(
            expression.operator(),
            collection,
            expression.elementName(),
            expression.elementSlot(),
            predicate,
            LanguageType.Scalar.BOOL,
            SemanticAst.dependencies(collection, predicate),
            expression.span()
        );
    }

    private static SemanticAst.Expression length(SemanticAst.Length expression, EvaluationFrame frame) {
        SemanticAst.Expression operand = simplify(expression.operand(), frame);
        if (operand instanceof SemanticAst.Literal literal) {
            if (literal.value() instanceof String text) {
                return literal(BigDecimal.valueOf(text.length()), expression.span());
            }
            if (literal.value() instanceof List<?> list) {
                return literal(BigDecimal.valueOf(list.size()), expression.span());
            }
        }
        if (operand == expression.operand()) {
            return expression;
        }
        return new SemanticAst.Length(operand, expression.type(), operand.dependencies(), expression.span());
    }

    /// A call always remains, because only a full evaluation can answer it.
    private static SemanticAst.Expression call(SemanticAst.Call expression, EvaluationFrame frame) {
        List<SemanticAst.Expression> arguments = expression
            .arguments()
            .stream()
            .map(argument -> simplify(argument, frame))
            .toList();
        return new SemanticAst.Call(
            expression.name(),
            arguments,
            expression.type(),
            SemanticAst.dependencies(arguments),
            expression.span()
        );
    }

    private static SemanticAst.Expression literal(
        @Nullable Object value,
        LanguageType type,
        LanguageDiagnostic.SourceSpan span
    ) {
        return new SemanticAst.Literal(value, type, Set.of(), span);
    }

    private static SemanticAst.Expression literal(@Nullable Object value, LanguageDiagnostic.SourceSpan span) {
        return literal(value, typeOf(value), span);
    }

    private static LanguageType typeOf(@Nullable Object value) {
        return switch (value) {
            case null -> LanguageType.Scalar.NULL;
            case Boolean _ -> LanguageType.Scalar.BOOL;
            case String _ -> LanguageType.Scalar.STRING;
            case Number _ -> LanguageType.Scalar.NUMBER;
            case List<?> list when list.isEmpty() -> new LanguageType.ListType(LanguageType.Scalar.NULL);
            case List<?> list -> listType(list);
            default -> throw new IllegalArgumentException("unsupported Embedded Language value");
        };
    }

    private static LanguageType.ListType listType(List<?> values) {
        LanguageType element = typeOf(values.getFirst());
        for (int index = 1; index < values.size(); index++) {
            if (!typeOf(values.get(index)).equals(element)) {
                throw new IllegalArgumentException("unsupported heterogeneous Embedded Language list");
            }
        }
        return new LanguageType.ListType(element);
    }

    private static boolean conforms(@Nullable Object value, SemanticAst program) {
        if (value == null) {
            return program.resultNullable() || program.resultType() == LanguageType.Scalar.NULL;
        }
        return EmbeddedLanguageEvaluator.matchesType(value, program.resultType());
    }

    private static EmbeddedLanguageException incompatible(LanguageDiagnostic.SourceSpan span) {
        return new EmbeddedLanguageException(
            new LanguageDiagnostic(
                LanguageDiagnostic.Category.TypeError,
                "partial result has an incompatible type",
                span
            )
        );
    }
}
