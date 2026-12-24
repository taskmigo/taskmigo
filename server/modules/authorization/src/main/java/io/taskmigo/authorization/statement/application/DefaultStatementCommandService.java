package io.taskmigo.authorization.statement.application;

import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.application.internal.StatementCommandService;
import io.taskmigo.authorization.statement.application.internal.StatementMutationResult;
import io.taskmigo.authorization.statement.domain.Statement;
import io.taskmigo.authorization.statement.domain.StatementCode;
import io.taskmigo.authorization.statement.domain.StatementRuleViolation;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Applies canonical Statement mutations through a domain-shaped command repository.
public final class DefaultStatementCommandService implements StatementCommandService {

    /// Fills in the code that a Statement under test does not have yet.
    private static final String UNNAMED = "unnamed-draft";

    private final StatementCommandRepository statements;

    private final StatementPolicyValidator policies;

    public DefaultStatementCommandService(StatementCommandRepository statements, StatementPolicyValidator policies) {
        this.statements = statements;
        this.policies = policies;
    }

    @Override
    public UUID createRuntime(
        @Nullable String code,
        @Nullable String description,
        @Nullable Effect effect,
        @Nullable Scope scope,
        @Nullable String method,
        @Nullable String path,
        @Nullable String policy
    ) {
        Statement statement = Statement.create(
            UUID.randomUUID(),
            code,
            description,
            effect,
            scope,
            method,
            path,
            policy
        );
        if (this.statements.findByCode(statement.code()).isPresent()) {
            throw StatementRuleViolation.duplicateCode();
        }
        this.validatePolicy(statement);
        this.statements.save(statement);
        return statement.id();
    }

    @Override
    public void check(
        @Nullable Effect effect,
        @Nullable Scope scope,
        @Nullable String method,
        @Nullable String path,
        @Nullable String policy
    ) {
        this.validatePolicy(Statement.create(UUID.randomUUID(), UNNAMED, null, effect, scope, method, path, policy));
    }

    @Override
    public StatementMutationResult reconcileManaged(
        @Nullable String code,
        @Nullable String description,
        @Nullable Effect effect,
        @Nullable Scope scope,
        @Nullable String method,
        @Nullable String path,
        @Nullable String policy
    ) {
        StatementCode normalizedCode = StatementCode.of(code);
        Statement existing = this.statements.findByCode(normalizedCode).orElse(null);
        if (existing == null) {
            Statement created = Statement.create(
                UUID.randomUUID(),
                normalizedCode.value(),
                description,
                effect,
                scope,
                method,
                path,
                policy
            );
            this.statements.save(created);
            return new StatementMutationResult(created.id(), true, true);
        }

        boolean changed = existing.reconcile(description, effect, scope, method, path, policy);
        if (changed) {
            this.statements.save(existing);
        }
        return new StatementMutationResult(existing.id(), false, changed);
    }

    @Override
    public Optional<Statement> findById(UUID id) {
        return this.statements.findById(id);
    }

    @Override
    public Optional<Statement> findByCode(@Nullable String code) {
        return this.statements.findByCode(StatementCode.of(code));
    }

    @Override
    public void delete(Statement statement) {
        this.statements.delete(statement);
    }

    private void validatePolicy(Statement statement) {
        this.policies.validate(
            statement.scope(),
            statement.target().method(),
            statement.target().path(),
            statement.policy().source()
        );
    }
}
