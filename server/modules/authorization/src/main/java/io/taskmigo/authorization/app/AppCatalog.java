package io.taskmigo.authorization.app;

import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.authorization.object.model.ObjectAuthorizationExpression;
import io.taskmigo.authorization.object.model.ObjectAuthorizationExpression.Binary;
import io.taskmigo.authorization.object.model.ObjectAuthorizationExpression.Literal;
import io.taskmigo.authorization.object.model.ObjectAuthorizationExpression.Reference;
import io.taskmigo.authorization.object.model.ObjectAuthorizationExpression.Unary;
import io.taskmigo.authorization.object.model.ObjectAuthorizationExpression.UnaryOperator;
import io.taskmigo.authorization.object.model.ObjectAuthorizationPredicateModel;
import io.taskmigo.authorization.object.model.ObjectAuthorizationPredicateModels;
import java.util.List;
import java.util.Objects;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Component;

/// Lists the apps of the workspace. The product defines them, so they live in code instead of the database.
@Component
public final class AppCatalog {

    private static final List<AppInfo> APPS = Stream.of(
        "tickets",
        "users",
        "groups",
        "ticketTypes",
        "ticketFields",
        "roles",
        "statements",
        "configuration",
        "audit"
    )
        .map(AppInfo::new)
        .toList();

    private final ListAppsQuerySchema schema;

    AppCatalog(ListAppsQuerySchema schema) {
        this.schema = schema;
    }

    /// Returns the apps the predicate lets the caller see, in catalog order.
    ///
    /// @param predicate the Object Authorization of the list-apps operation
    /// @throws IllegalArgumentException when the predicate belongs to another operation
    public List<AppInfo> list(ObjectAuthorizationPredicate<AppInfo> predicate) {
        ObjectAuthorizationPredicateModel model = ObjectAuthorizationPredicateModels.model(predicate);
        if (!model.schemaIdentity().equals(this.schema.identity())) {
            throw new IllegalArgumentException("Object Authorization Predicate does not belong to the app list");
        }
        return APPS.stream()
            .filter(app -> matches(model.expression(), app))
            .toList();
    }

    private static boolean matches(ObjectAuthorizationExpression expression, AppInfo app) {
        return switch (expression) {
            case Literal literal when literal.value() instanceof Boolean value -> value;
            case Unary unary when unary.operator() == UnaryOperator.NOT -> !matches(unary.operand(), app);
            case Binary binary -> matchesBinary(binary, app);
            default -> throw unsupported();
        };
    }

    private static boolean matchesBinary(Binary binary, AppInfo app) {
        return switch (binary.operator()) {
            case AND -> matches(binary.left(), app) && matches(binary.right(), app);
            case OR -> matches(binary.left(), app) || matches(binary.right(), app);
            case EQUAL -> Objects.equals(value(binary.left(), app), value(binary.right(), app));
            case NOT_EQUAL -> !Objects.equals(value(binary.left(), app), value(binary.right(), app));
            case CONTAINS -> {
                if (
                    !(value(binary.left(), app) instanceof String text) ||
                    !(value(binary.right(), app) instanceof String part)
                ) {
                    throw unsupported();
                }
                yield text.contains(part);
            }
            default -> throw unsupported();
        };
    }

    private static @Nullable Object value(ObjectAuthorizationExpression expression, AppInfo app) {
        return switch (expression) {
            case Literal literal -> literal.value();
            case Reference reference when (
                reference.root().equals("object") && reference.path().equals(ListAppsQuerySchema.CODE.segments())
            ) -> app.code();
            default -> throw unsupported();
        };
    }

    private static IllegalArgumentException unsupported() {
        return new IllegalArgumentException("Unsupported Object Authorization expression for apps");
    }
}
