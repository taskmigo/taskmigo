package io.taskmigo.authorization.statement.application.internal;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.statement.StatementDefinition;
import io.taskmigo.authorization.statement.domain.Statement;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Defines Access-Control-internal Statement commands shared by runtime and managed provisioning paths.
public interface StatementCommandService {
    UUID createRuntime(AccessScope accessScope, StatementDefinition definition);

    /// Applies the rules of {@link #createRuntime} that concern the rule itself, without storing it.
    void check(StatementDefinition definition);

    StatementMutationResult reconcileManaged(AccessScope accessScope, StatementDefinition definition);

    /// Returns the Statement when it belongs to the access scope.
    Optional<Statement> findById(AccessScope accessScope, UUID id);

    Optional<Statement> findByCode(AccessScope accessScope, @Nullable String code);

    void delete(Statement statement);
}
