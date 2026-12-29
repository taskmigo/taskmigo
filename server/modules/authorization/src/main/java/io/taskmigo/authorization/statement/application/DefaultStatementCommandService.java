package io.taskmigo.authorization.statement.application;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.statement.StatementDefinition;
import io.taskmigo.authorization.statement.application.internal.StatementCommandService;
import io.taskmigo.authorization.statement.application.internal.StatementMutationResult;
import io.taskmigo.authorization.statement.domain.Statement;
import io.taskmigo.authorization.statement.domain.StatementCode;
import io.taskmigo.authorization.statement.domain.StatementRuleViolation;
import io.taskmigo.authorization.statement.domain.StatementTarget;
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
    public UUID createRuntime(AccessScope accessScope, StatementDefinition definition) {
        Statement statement = Statement.create(UUID.randomUUID(), accessScope, definition);
        if (this.statements.findByCode(accessScope, statement.code()).isPresent()) {
            throw StatementRuleViolation.duplicateCode();
        }
        this.validatePolicy(statement);
        this.statements.save(statement);
        return statement.id();
    }

    @Override
    public void check(StatementDefinition definition) {
        this.validatePolicy(
            Statement.create(
                UUID.randomUUID(),
                AccessScope.INSTANCE,
                new StatementDefinition(
                    UNNAMED,
                    null,
                    definition.effect(),
                    definition.scope(),
                    definition.method(),
                    definition.path(),
                    definition.policy(),
                    definition.applicability(),
                    definition.resource()
                )
            )
        );
    }

    @Override
    public StatementMutationResult reconcileManaged(AccessScope accessScope, StatementDefinition definition) {
        Statement existing = this.findByCode(accessScope, definition.code()).orElse(null);
        if (existing == null) {
            Statement created = Statement.create(UUID.randomUUID(), accessScope, definition);
            this.statements.save(created);
            return new StatementMutationResult(created.id(), true, true);
        }

        boolean changed = existing.reconcile(definition);
        if (changed) {
            this.statements.save(existing);
        }
        return new StatementMutationResult(existing.id(), false, changed);
    }

    @Override
    public Optional<Statement> findById(AccessScope accessScope, UUID id) {
        return this.statements.findById(id).filter(statement -> statement.accessScope().equals(accessScope));
    }

    @Override
    public Optional<Statement> findByCode(AccessScope accessScope, @Nullable String code) {
        return this.statements.findByCode(accessScope, StatementCode.of(code));
    }

    @Override
    public void delete(Statement statement) {
        this.statements.delete(statement);
    }

    private void validatePolicy(Statement statement) {
        String policy = statement.policy().source();
        switch (statement.target()) {
            case StatementTarget.Api api -> this.policies.validate(
                statement.scope(),
                api.method(),
                api.path(),
                policy,
                statement.applicability()
            );
            case StatementTarget.Ui ui -> this.policies.validateUi(ui.resource(), policy, statement.applicability());
        }
    }
}
