package io.taskmigo.authorization.statement;

/// Identifies what a Statement decides about: an HTTP request, queried objects, or the access that a change gives.
///
/// It has nothing to do with an {@link io.taskmigo.authorization.core.AccessScope}.
public enum Scope {
    OBJECT,
    REQUEST,
    DELEGATION;

    /// Parses the canonical lowercase scope name used by external configuration adapters.
    public static Scope from(String value) {
        return switch (value) {
            case "request" -> REQUEST;
            case "object" -> OBJECT;
            case "delegation" -> DELEGATION;
            default -> throw new IllegalArgumentException("scope must be exactly request, object or delegation");
        };
    }
}
