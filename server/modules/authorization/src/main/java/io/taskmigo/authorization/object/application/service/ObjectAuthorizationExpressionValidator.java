package io.taskmigo.authorization.object.application.service;

import io.taskmigo.authorization.core.AuthorizationException;
import io.taskmigo.authorization.object.model.ObjectAuthorizationExpression;
import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.query.QueryFieldDescriptor;
import io.taskmigo.query.QueryOperator;
import io.taskmigo.query.QueryPath;
import io.taskmigo.query.QuerySchemaView;
import java.time.DateTimeException;

/// Validates Object Authorization object paths and operators against the operation query schema.
final class ObjectAuthorizationExpressionValidator {

    private ObjectAuthorizationExpressionValidator() {}

    static void validate(ObjectAuthorizationExpression expression, QuerySchemaView schema) {
        validate(expression, schema, QueryFieldContext.empty());
    }

    static void validate(
        ObjectAuthorizationExpression expression,
        QuerySchemaView schema,
        QueryFieldContext queryContext
    ) {
        switch (expression) {
            case ObjectAuthorizationExpression.Literal _ -> {
            }
            // #635: the database cannot use an attribute alone as a condition, so every request would fail.
            case ObjectAuthorizationExpression.Reference _ -> throw invalid(
                "a true or false attribute needs a comparison such as == true"
            );
            case ObjectAuthorizationExpression.Binary binary -> validateBinary(binary, schema, queryContext);
            default -> throw invalid("unsupported object authorization expression");
        }
    }

    private static void validateBinary(
        ObjectAuthorizationExpression.Binary binary,
        QuerySchemaView schema,
        QueryFieldContext queryContext
    ) {
        switch (binary.operator()) {
            case AND, OR -> {
                validate(binary.left(), schema, queryContext);
                validate(binary.right(), schema, queryContext);
            }
            case EQUAL, NOT_EQUAL, GREATER, GREATER_OR_EQUAL, LESS, LESS_OR_EQUAL, CONTAINS -> {
                QueryOperator operator = operator(binary.operator());
                // #635: the database searches only inside an attribute and only for a value known beforehand.
                if (operator == QueryOperator.CONTAINS && (!isObject(binary.left()) || isObject(binary.right()))) {
                    throw invalid("contains must search an object attribute for a value that is not one");
                }
                requireOperator(binary.left(), operator, schema, queryContext);
                requireOperator(binary.right(), operator, schema, queryContext);
                validateOperand(binary.left(), schema, queryContext);
                validateOperand(binary.right(), schema, queryContext);
                requireFittingLiteral(binary.left(), binary.right(), schema, queryContext);
                requireFittingLiteral(binary.right(), binary.left(), schema, queryContext);
            }
            case IN, ADD, SUBTRACT, MULTIPLY, DIVIDE, MODULO -> throw invalid(
                "unsupported object authorization operator"
            );
        }
    }

    private static void validateOperand(
        ObjectAuthorizationExpression expression,
        QuerySchemaView schema,
        QueryFieldContext queryContext
    ) {
        switch (expression) {
            case ObjectAuthorizationExpression.Literal _ -> {
            }
            case ObjectAuthorizationExpression.Reference reference -> validateReference(
                reference,
                schema,
                queryContext
            );
            default -> throw invalid("comparison operands must be references or literals");
        }
    }

    private static void validateReference(
        ObjectAuthorizationExpression.Reference reference,
        QuerySchemaView schema,
        QueryFieldContext queryContext
    ) {
        if (reference.root().equals("object")) {
            schema
                .field(new QueryPath(reference.path()), queryContext)
                .orElseThrow(() -> invalid("object path is not queryable"));
        }
    }

    private static void requireOperator(
        ObjectAuthorizationExpression expression,
        QueryOperator operator,
        QuerySchemaView schema,
        QueryFieldContext queryContext
    ) {
        if (isObject(expression) && expression instanceof ObjectAuthorizationExpression.Reference reference) {
            QueryFieldDescriptor field = schema
                .field(new QueryPath(reference.path()), queryContext)
                .orElseThrow(() -> invalid("object path is not queryable"));
            if (!field.supports(operator)) {
                throw invalid("operator is not supported for object path " + field.path().text());
            }
        }
    }

    /// #635: a fixed value that does not fit the attribute, such as a malformed UUID, fails only in the database.
    private static void requireFittingLiteral(
        ObjectAuthorizationExpression literal,
        ObjectAuthorizationExpression attribute,
        QuerySchemaView schema,
        QueryFieldContext queryContext
    ) {
        if (
            !(literal instanceof ObjectAuthorizationExpression.Literal(Object value)) ||
            value == null ||
            !(attribute instanceof ObjectAuthorizationExpression.Reference reference) ||
            !isObject(attribute)
        ) {
            return;
        }
        QueryFieldDescriptor field = schema
            .field(new QueryPath(reference.path()), queryContext)
            .orElseThrow(() -> invalid("object path is not queryable"));
        try {
            ResourceValues.parse(field, value);
        } catch (IllegalArgumentException | DateTimeException _) {
            throw invalid(
                "\"" +
                    value +
                    "\" is not a valid " +
                    field.valueType() +
                    " value for object path " +
                    field.path().text()
            );
        }
    }

    private static boolean isObject(ObjectAuthorizationExpression expression) {
        return (
            expression instanceof ObjectAuthorizationExpression.Reference reference && reference.root().equals("object")
        );
    }

    private static QueryOperator operator(ObjectAuthorizationExpression.BinaryOperator operator) {
        return switch (operator) {
            case AND -> QueryOperator.AND;
            case OR -> QueryOperator.OR;
            case EQUAL -> QueryOperator.EQ;
            case NOT_EQUAL -> QueryOperator.NE;
            case GREATER -> QueryOperator.GT;
            case GREATER_OR_EQUAL -> QueryOperator.GTE;
            case LESS -> QueryOperator.LT;
            case LESS_OR_EQUAL -> QueryOperator.LTE;
            case CONTAINS -> QueryOperator.CONTAINS;
            case IN, ADD, SUBTRACT, MULTIPLY, DIVIDE, MODULO -> throw invalid(
                "unsupported object authorization operator"
            );
        };
    }

    private static AuthorizationException invalid(String message) {
        return new AuthorizationException("Invalid Object authorization policy: " + message);
    }
}
