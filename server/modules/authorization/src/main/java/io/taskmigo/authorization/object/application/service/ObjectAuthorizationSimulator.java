package io.taskmigo.authorization.object.application.service;

import io.taskmigo.authorization.core.AuthorizationException;
import io.taskmigo.authorization.object.application.api.ObjectAuthorizationSimulation;
import io.taskmigo.authorization.object.model.ObjectAuthorizationExpression;
import io.taskmigo.authorization.object.model.ObjectAuthorizationExpression.Binary;
import io.taskmigo.authorization.object.model.ObjectAuthorizationExpression.BinaryOperator;
import io.taskmigo.authorization.object.model.ObjectAuthorizationExpression.Literal;
import io.taskmigo.authorization.object.model.ObjectAuthorizationExpression.Reference;
import io.taskmigo.authorization.object.model.ObjectAuthorizationExpression.Unary;
import io.taskmigo.authorization.object.model.ObjectAuthorizationExpression.UnaryOperator;
import io.taskmigo.language.CompiledSource;
import io.taskmigo.language.EmbeddedLanguageException;
import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.query.QueryFieldDescriptor;
import io.taskmigo.query.QuerySchemaView;
import java.time.DateTimeException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import org.jspecify.annotations.Nullable;

/// Mirrors the query binding of Object Statements in memory, including its three-valued logic.
public final class ObjectAuthorizationSimulator implements ObjectAuthorizationSimulation {

    @Override
    public ResourceReading read(QuerySchemaView schema, QueryFieldContext context, Map<String, ?> attributes) {
        Map<String, QueryFieldDescriptor> fields = new LinkedHashMap<>();
        schema.fields(context).forEach(field -> fields.put(field.path().text(), field));
        Map<String, Object> values = new LinkedHashMap<>();
        List<InvalidAttribute> invalid = new ArrayList<>();
        attributes.forEach((path, raw) -> {
            QueryFieldDescriptor field = fields.get(path);
            if (field == null) {
                invalid.add(new InvalidAttribute(path, null));
                return;
            }
            if (raw == null) {
                if (!field.nullable()) {
                    invalid.add(new InvalidAttribute(path, field.valueType()));
                }
                return;
            }
            try {
                Object value = ResourceValues.parse(field, raw);
                // An empty selection is stored as no value at all.
                if (!(value instanceof List<?> selected && selected.isEmpty())) {
                    values.put(path, value);
                }
            } catch (IllegalArgumentException | DateTimeException _) {
                invalid.add(new InvalidAttribute(path, field.valueType()));
            }
        });
        return new ResourceReading(new Resource(schema, context, fields, values), invalid);
    }

    @Override
    public Verdict evaluate(CompiledSource policy, Map<String, ?> roots, Resource resource) {
        Set<String> missing = new TreeSet<>();
        try {
            ObjectAuthorizationExpressionValidator.validate(
                policy.map(LanguageObjectAuthorizationExpressionVisitor.INSTANCE),
                resource.schema(),
                resource.context()
            );
            ObjectAuthorizationExpression expression = ObjectAuthorizationService.partial(policy, roots);
            Truth truth = truth(expression, resource, missing);
            Set<String> compared = new TreeSet<>();
            collectAttributes(expression, compared);
            return new Verdict(truth, compared, missing, null);
        } catch (
            AuthorizationException
            | EmbeddedLanguageException
            | IllegalArgumentException
            | DateTimeException exception
        ) {
            return new Verdict(Truth.UNKNOWN, Set.of(), Set.of(), String.valueOf(exception.getMessage()));
        }
    }

    private static Truth truth(ObjectAuthorizationExpression expression, Resource resource, Set<String> missing) {
        return switch (expression) {
            case Literal(Boolean value) -> of(value);
            case Unary(UnaryOperator operator, ObjectAuthorizationExpression operand) when (
                operator == UnaryOperator.NOT
            ) -> not(truth(operand, resource, missing));
            // Both sides are always read, so every missing attribute is reported at once.
            case Binary binary when binary.operator() == BinaryOperator.AND -> and(
                truth(binary.left(), resource, missing),
                truth(binary.right(), resource, missing)
            );
            case Binary binary when binary.operator() == BinaryOperator.OR -> not(
                and(not(truth(binary.left(), resource, missing)), not(truth(binary.right(), resource, missing)))
            );
            case Binary binary when binary.operator() == BinaryOperator.CONTAINS -> contains(binary, resource, missing);
            case Binary binary -> comparison(binary, resource, missing);
            default -> throw new IllegalArgumentException("a condition must be a comparison, contains, true or false");
        };
    }

    /// Collects the attributes of a condition that was evaluated, so it holds only operators that {@link #truth} knows.
    private static void collectAttributes(ObjectAuthorizationExpression expression, Set<String> attributes) {
        switch (expression) {
            case Reference reference -> attributes.add(String.join(".", reference.path()));
            case Unary unary -> collectAttributes(unary.operand(), attributes);
            case Binary binary -> {
                collectAttributes(binary.left(), attributes);
                collectAttributes(binary.right(), attributes);
            }
            default -> {
            }
        }
    }

    private static Truth contains(Binary binary, Resource resource, Set<String> missing) {
        if (!(binary.left() instanceof Reference reference) || !(binary.right() instanceof Literal(String text))) {
            throw new IllegalArgumentException("contains needs an object attribute and a fixed text");
        }
        QueryFieldDescriptor field = field(reference, resource);
        Object value = value(reference, resource, missing);
        if (field.membership()) {
            return of(value instanceof List<?> selected ? selected.contains(text) : text.equals(value));
        }
        return value == null ? Truth.UNKNOWN : of(((String) value).contains(text));
    }

    private static Truth comparison(Binary binary, Resource resource, Set<String> missing) {
        BinaryOperator operator = binary.operator();
        if (isNull(binary.left()) || isNull(binary.right())) {
            if (operator != BinaryOperator.EQUAL && operator != BinaryOperator.NOT_EQUAL) {
                throw new IllegalArgumentException("null can only be compared with == and !=");
            }
            Object value = value(isNull(binary.left()) ? binary.right() : binary.left(), resource, missing);
            return of((operator == BinaryOperator.EQUAL) == (value == null));
        }
        Object left = operand(binary.left(), binary.right(), resource, missing);
        Object right = operand(binary.right(), binary.left(), resource, missing);
        if (left == null || right == null) {
            return Truth.UNKNOWN;
        }
        return of(
            switch (operator) {
                case EQUAL -> ResourceValues.same(left, right);
                case NOT_EQUAL -> !ResourceValues.same(left, right);
                case GREATER -> ResourceValues.compare(left, right) > 0;
                case GREATER_OR_EQUAL -> ResourceValues.compare(left, right) >= 0;
                case LESS -> ResourceValues.compare(left, right) < 0;
                case LESS_OR_EQUAL -> ResourceValues.compare(left, right) <= 0;
                default -> throw new IllegalArgumentException("unsupported comparison operator " + operator);
            }
        );
    }

    /// Reads one comparison operand; a literal takes the type of the attribute it is compared with.
    private static @Nullable Object operand(
        ObjectAuthorizationExpression operand,
        ObjectAuthorizationExpression other,
        Resource resource,
        Set<String> missing
    ) {
        Object value = value(operand, resource, missing);
        if (operand instanceof Literal && other instanceof Reference reference && value != null) {
            return ResourceValues.parse(field(reference, resource), value);
        }
        // Equality never interprets a multiple selection as one value.
        return value instanceof List<?> ? null : value;
    }

    private static @Nullable Object value(
        ObjectAuthorizationExpression expression,
        Resource resource,
        Set<String> missing
    ) {
        return switch (expression) {
            case Literal(var value) -> value;
            case Reference reference -> {
                QueryFieldDescriptor field = field(reference, resource);
                String path = field.path().text();
                Object value = resource.values().get(path);
                if (value == null && !field.nullable()) {
                    missing.add(path);
                }
                yield value;
            }
            default -> throw new IllegalArgumentException("comparison operands must be attributes or fixed values");
        };
    }

    private static QueryFieldDescriptor field(Reference reference, Resource resource) {
        QueryFieldDescriptor field = resource.fields().get(String.join(".", reference.path()));
        if (field == null || !reference.root().equals("object")) {
            throw new IllegalArgumentException("unknown attribute " + String.join(".", reference.path()));
        }
        return field;
    }

    private static boolean isNull(ObjectAuthorizationExpression expression) {
        return expression instanceof Literal literal && literal.value() == null;
    }

    private static Truth of(boolean value) {
        return value ? Truth.TRUE : Truth.FALSE;
    }

    private static Truth not(Truth truth) {
        return switch (truth) {
            case TRUE -> Truth.FALSE;
            case FALSE -> Truth.TRUE;
            case UNKNOWN -> Truth.UNKNOWN;
        };
    }

    private static Truth and(Truth left, Truth right) {
        if (left == Truth.FALSE || right == Truth.FALSE) {
            return Truth.FALSE;
        }
        return left == Truth.TRUE && right == Truth.TRUE ? Truth.TRUE : Truth.UNKNOWN;
    }
}
