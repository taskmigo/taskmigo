package io.taskmigo.authorization.statement;

import io.taskmigo.authorization.core.AccessScope;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Exposes a persisted authorization Statement to authorization evaluators and application consumers.
///
/// @param accessScope the access scope that owns the Statement
/// @param applicability the access scopes in which it counts
public record StatementInfo(
    UUID id,
    String code,
    @Nullable String description,
    Effect effect,
    Scope scope,
    TargetInfo target,
    String policy,
    AccessScope accessScope,
    Applicability applicability
) {
    /// Describes a Statement of the Instance that counts there and nowhere else.
    public StatementInfo(
        UUID id,
        String code,
        @Nullable String description,
        Effect effect,
        Scope scope,
        TargetInfo target,
        String policy
    ) {
        this(
            id,
            code,
            description,
            effect,
            scope,
            target,
            policy,
            AccessScope.INSTANCE,
            Applicability.exact(AccessScope.INSTANCE)
        );
    }
}
