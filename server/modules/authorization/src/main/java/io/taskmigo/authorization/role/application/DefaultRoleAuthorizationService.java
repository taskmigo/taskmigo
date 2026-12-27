package io.taskmigo.authorization.role.application;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.audit.model.AuditChange;
import io.taskmigo.audit.model.AuditChanges;
import io.taskmigo.audit.model.AuditOperation;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.core.AccessScopeAudit;
import io.taskmigo.authorization.delegation.AccessChange;
import io.taskmigo.authorization.delegation.AccessDelegation;
import io.taskmigo.authorization.delegation.AccessState;
import io.taskmigo.authorization.delegation.application.api.AccessInventory;
import io.taskmigo.authorization.role.application.api.RoleAuthorizationService;
import io.taskmigo.authorization.role.application.internal.RoleCommandService;
import io.taskmigo.authorization.statement.StatementDefinition;
import io.taskmigo.authorization.statement.StatementException;
import io.taskmigo.authorization.statement.application.api.StatementService;
import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.transaction.annotation.Transactional;

/// Orchestrates Role-to-Statement assignment through the canonical Role command path.
@Transactional
public class DefaultRoleAuthorizationService implements RoleAuthorizationService {

    private final RoleCommandService roles;
    private final RoleQueryRepository queries;
    private final StatementService statements;
    private final AccessInventory access;
    private final AuditRecorder audits;

    public DefaultRoleAuthorizationService(
        RoleCommandService roles,
        RoleQueryRepository queries,
        StatementService statements,
        AccessInventory access,
        AuditRecorder audits
    ) {
        this.roles = roles;
        this.queries = queries;
        this.statements = statements;
        this.access = access;
        this.audits = audits;
    }

    @Override
    public void setStatements(
        AccessScope accessScope,
        UUID roleId,
        Collection<UUID> statementIds,
        AccessDelegation delegation
    ) {
        this.access.lock(accessScope);
        Set<UUID> requestedIds = Set.copyOf(statementIds);
        this.statements.requireStatements(accessScope, requestedIds);
        this.changeStatements(accessScope, roleId, delegation, () ->
            this.roles.replaceStatements(accessScope, roleId, requestedIds)
        );
    }

    @Override
    public void deleteStatement(AccessScope accessScope, UUID statementId, AccessDelegation delegation) {
        this.access.lock(accessScope);
        // #690: Deleting a Statement takes it from every Role, so an installed Role would allow something else.
        if (this.belongsTo(accessScope, statementId) && this.queries.installedRoleHas(statementId)) {
            throw new StatementException(
                StatementException.Type.CONFLICT,
                "Statement belongs to a Role that is installed with the product and cannot be deleted"
            );
        }
        AccessState before = this.access.ofStatement(statementId);
        this.statements.deleteStatement(accessScope, statementId);
        delegation.require(new AccessChange(accessScope, before, AccessState.NOTHING));
    }

    @Override
    public UUID createStatement(
        AccessScope accessScope,
        StatementDefinition definition,
        Collection<UUID> roleIds,
        AccessDelegation delegation
    ) {
        this.access.lock(accessScope);
        UUID statementId = this.statements.create(accessScope, definition, delegation);
        for (UUID roleId : Set.copyOf(roleIds)) {
            this.changeStatements(accessScope, roleId, delegation, () ->
                this.roles.addStatement(accessScope, roleId, statementId)
            );
        }
        return statementId;
    }

    /// A Statement of another access scope must read as one that does not exist, whatever has it.
    private boolean belongsTo(AccessScope accessScope, UUID statementId) {
        return this.statements
            .statementsByIds(Set.of(statementId))
            .stream()
            .anyMatch(statement -> statement.accessScope().equals(accessScope));
    }

    private void changeStatements(AccessScope accessScope, UUID roleId, AccessDelegation delegation, Runnable change) {
        AccessState before = this.access.ofRole(accessScope, roleId);
        List<String> previous = this.statementIds(roleId);
        change.run();
        delegation.require(new AccessChange(accessScope, before, this.access.ofRole(accessScope, roleId)));
        List<AuditChange> recorded = AuditChanges.builder()
            .changed("statementIds", previous, this.statementIds(roleId))
            .build();
        if (!recorded.isEmpty()) {
            this.audits.record("role", roleId, AuditOperation.UPDATE, () ->
                AccessScopeAudit.with(accessScope, recorded)
            );
        }
    }

    private List<String> statementIds(UUID roleId) {
        return this.queries
            .statementIdsByRole(Set.of(roleId))
            .getOrDefault(roleId, Set.of())
            .stream()
            .sorted()
            .map(UUID::toString)
            .toList();
    }
}
