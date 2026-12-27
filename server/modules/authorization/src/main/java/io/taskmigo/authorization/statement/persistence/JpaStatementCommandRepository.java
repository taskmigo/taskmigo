package io.taskmigo.authorization.statement.persistence;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.statement.StatementException;
import io.taskmigo.authorization.statement.application.StatementCommandRepository;
import io.taskmigo.authorization.statement.domain.Statement;
import io.taskmigo.authorization.statement.domain.StatementCode;
import java.util.Optional;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Repository;

/// Persists canonical Statement aggregate state through JPA without exposing revision metadata to the domain.
@Repository
public class JpaStatementCommandRepository implements StatementCommandRepository {

    private final StatementRepository statements;

    JpaStatementCommandRepository(StatementRepository statements) {
        this.statements = statements;
    }

    @Override
    public Optional<Statement> findById(UUID id) {
        return this.statements.findById(id).map(StatementEntity::toDomain);
    }

    @Override
    public Optional<Statement> findByCode(AccessScope accessScope, StatementCode code) {
        return this.statements
            .findByAccessScopeIdAndCode(accessScope.id(), code.value())
            .map(StatementEntity::toDomain);
    }

    @Override
    public void save(Statement statement) {
        StatementEntity existing = this.statements.findById(statement.id()).orElse(null);
        if (existing == null) {
            try {
                this.statements.saveAndFlush(StatementEntity.from(statement));
            } catch (DataIntegrityViolationException exception) {
                throw new StatementException(
                    StatementException.Type.CONFLICT,
                    "Statement code already exists",
                    exception
                );
            }
            return;
        }
        existing.update(statement);
        this.statements.flush();
    }

    @Override
    public void delete(Statement statement) {
        this.statements.deleteById(statement.id());
        this.statements.flush();
    }
}
