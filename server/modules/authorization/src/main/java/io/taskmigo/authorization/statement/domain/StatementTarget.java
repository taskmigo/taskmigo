package io.taskmigo.authorization.statement.domain;

import io.taskmigo.authorization.statement.Scope;
import org.jspecify.annotations.Nullable;

/// Represents the structurally valid target persisted by a Statement: an API, or parts of the user interface for a
/// Statement of UI scope.
///
/// Regex compilation, UI name patterns and target applicability are authorization-runtime concerns and are deliberately
/// not validated here.
public sealed interface StatementTarget {
    /// Selects the HTTP operations of a Statement that is not of UI scope.
    record Api(String method, String path) implements StatementTarget {}

    /// Selects the parts of the user interface of a Statement of UI scope.
    record Ui(String resource) implements StatementTarget {}

    int MAX_METHOD_LENGTH = 16;
    int MAX_PATH_LENGTH = 2000;
    int MAX_RESOURCE_LENGTH = 255;

    /// Creates the target that the scope needs, while enforcing only canonical structural constraints.
    static StatementTarget of(Scope scope, @Nullable String method, @Nullable String path, @Nullable String resource) {
        if (scope == Scope.UI) {
            if (method != null || path != null) {
                throw StatementRuleViolation.targetDoesNotFit("a ui Statement has target.ui and no target.api");
            }
            return new Ui(required(resource, "target.ui.resource", MAX_RESOURCE_LENGTH));
        }
        if (resource != null) {
            throw StatementRuleViolation.targetDoesNotFit("only a ui Statement has target.ui");
        }
        return new Api(
            required(method, "target.api.method", MAX_METHOD_LENGTH),
            required(path, "target.api.path", MAX_PATH_LENGTH)
        );
    }

    private static String required(@Nullable String value, String field, int maxLength) {
        if (value == null || value.isBlank()) {
            throw StatementRuleViolation.nonBlank(field);
        }
        String trimmed = value.trim();
        if (trimmed.length() > maxLength) {
            throw StatementRuleViolation.tooLong(field, maxLength);
        }
        return trimmed;
    }
}
