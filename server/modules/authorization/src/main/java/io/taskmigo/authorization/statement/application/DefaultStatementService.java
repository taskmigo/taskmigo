package io.taskmigo.authorization.statement.application;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.audit.model.AuditChange;
import io.taskmigo.audit.model.AuditChanges;
import io.taskmigo.audit.model.AuditOperation;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.core.AccessScopeAudit;
import io.taskmigo.authorization.core.AuthorizationException;
import io.taskmigo.authorization.delegation.AccessChange;
import io.taskmigo.authorization.delegation.AccessDelegation;
import io.taskmigo.authorization.delegation.AccessState;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.authorization.statement.StatementDefinition;
import io.taskmigo.authorization.statement.StatementException;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.authorization.statement.application.api.StatementService;
import io.taskmigo.authorization.statement.application.internal.StatementCommandService;
import io.taskmigo.authorization.statement.domain.StatementRuleViolation;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.query.ListQuerySpec;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.transaction.annotation.Transactional;

/// Coordinates published runtime Statement commands and projection queries.
@Transactional
public class DefaultStatementService implements StatementService {

    private static final String ENTITY_TYPE = "statement";

    private final StatementCommandService commands;
    private final StatementQueryRepository statements;
    private final AuditRecorder audits;

    public DefaultStatementService(
        StatementCommandService commands,
        StatementQueryRepository statements,
        AuditRecorder audits
    ) {
        this.commands = commands;
        this.statements = statements;
        this.audits = audits;
    }

    @Override
    public UUID create(AccessScope accessScope, StatementDefinition definition, AccessDelegation delegation) {
        UUID id;
        try {
            id = this.commands.createRuntime(accessScope, definition);
        } catch (StatementRuleViolation exception) {
            throw badRequest(exception);
        }
        StatementInfo created = this.statements.findByIds(Set.of(id)).getFirst();
        delegation.require(new AccessChange(accessScope, AccessState.NOTHING, AccessState.of(created)));
        this.audits.record(ENTITY_TYPE, id, AuditOperation.CREATE, () ->
            AccessScopeAudit.with(accessScope, changes(created))
        );
        return id;
    }

    @Transactional(readOnly = true)
    @Override
    public void check(StatementDefinition definition) {
        try {
            this.commands.check(definition);
        } catch (StatementRuleViolation exception) {
            throw badRequest(exception);
        }
    }

    @Override
    public void deleteStatement(AccessScope accessScope, UUID id) {
        var statement = this.commands
            .findById(accessScope, id)
            .orElseThrow(() -> new StatementException(StatementException.Type.NOT_FOUND, "Statement not found"));
        this.commands.delete(statement);
        this.audits.record(ENTITY_TYPE, id, AuditOperation.DELETE, () ->
            AccessScopeAudit.with(accessScope, List.of(AuditChange.visible("code", statement.code().value(), null)))
        );
    }

    @Transactional(readOnly = true)
    @Override
    public OffsetPage<StatementInfo> list(
        AccessScope accessScope,
        int page,
        int perPage,
        ListQuerySpec<StatementInfo> query,
        ObjectAuthorizationPredicate<StatementInfo> authorization
    ) {
        return this.statements.list(accessScope, page, perPage, query, authorization);
    }

    @Transactional(readOnly = true)
    @Override
    public void requireStatements(AccessScope accessScope, Collection<UUID> ids) {
        if (!this.statements.containsAll(accessScope, Set.copyOf(ids))) {
            throw new AuthorizationException("One or more Statements do not exist");
        }
    }

    @Transactional(readOnly = true)
    @Override
    public List<StatementInfo> statementsByIds(Collection<UUID> ids) {
        if (ids.isEmpty()) {
            return List.of();
        }
        return this.statements
            .findByIds(Set.copyOf(ids))
            .stream()
            .sorted(Comparator.comparing(StatementInfo::code))
            .toList();
    }

    private static List<AuditChange> changes(StatementInfo created) {
        return AuditChanges.builder()
            .changed("code", null, created.code())
            .changed("description", null, created.description())
            .changed("effect", null, created.effect())
            .changed("scope", null, created.scope())
            .changed("method", null, created.target().api() == null ? null : created.target().requiredApi().method())
            .changed("path", null, created.target().api() == null ? null : created.target().requiredApi().path())
            .changed("resource", null, created.target().ui() == null ? null : created.target().requiredUi().resource())
            .sensitiveChanged("policy", null, created.policy())
            .changed("applicability", null, created.applicability().toString())
            .build();
    }

    private static AuthorizationException badRequest(StatementRuleViolation exception) {
        return new AuthorizationException(exception.detail());
    }
}
