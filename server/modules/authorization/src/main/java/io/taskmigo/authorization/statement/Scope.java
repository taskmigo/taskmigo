package io.taskmigo.authorization.statement;

/// Identifies what a Statement decides about: an HTTP request, queried objects, the access that a change gives, or what
/// the user interface shows.
///
/// It has nothing to do with an {@link io.taskmigo.authorization.core.AccessScope}.
public enum Scope {
    OBJECT,
    REQUEST,
    DELEGATION,
    UI;

    /// Parses the canonical lowercase scope name used by external configuration adapters.
    public static Scope from(String value) {
        return switch (value) {
            case "request" -> REQUEST;
            case "object" -> OBJECT;
            case "delegation" -> DELEGATION;
            case "ui" -> UI;
            default -> throw new IllegalArgumentException("scope must be exactly request, object, delegation or ui");
        };
    }
}
