package io.taskmigo.authorization.statement;

import org.jspecify.annotations.Nullable;

/// Everything that makes up a Statement except who owns it, as somebody requested it and before it is checked.
///
/// @param applicability where the Statement counts, or null for the access scope that owns it
/// @param resource the UI target of a Statement of UI scope, which has no method and path
public record StatementDefinition(
    @Nullable String code,
    @Nullable String description,
    @Nullable Effect effect,
    @Nullable Scope scope,
    @Nullable String method,
    @Nullable String path,
    @Nullable String policy,
    @Nullable Applicability applicability,
    @Nullable String resource
) {
    /// Defines a Statement that targets an API.
    public StatementDefinition(
        @Nullable String code,
        @Nullable String description,
        @Nullable Effect effect,
        @Nullable Scope scope,
        @Nullable String method,
        @Nullable String path,
        @Nullable String policy,
        @Nullable Applicability applicability
    ) {
        this(code, description, effect, scope, method, path, policy, applicability, null);
    }

    /// Defines a Statement that counts in the access scope that owns it.
    public StatementDefinition(
        @Nullable String code,
        @Nullable String description,
        @Nullable Effect effect,
        @Nullable Scope scope,
        @Nullable String method,
        @Nullable String path,
        @Nullable String policy
    ) {
        this(code, description, effect, scope, method, path, policy, null);
    }
}
