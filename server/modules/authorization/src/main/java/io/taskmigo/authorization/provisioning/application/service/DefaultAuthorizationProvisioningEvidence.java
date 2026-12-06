package io.taskmigo.authorization.provisioning.application.service;

import io.taskmigo.authorization.provisioning.application.api.AuthorizationProvisioningEvidence;
import io.taskmigo.authorization.role.application.RoleCommandRepository;
import io.taskmigo.authorization.statement.application.StatementCommandRepository;
import org.springframework.transaction.annotation.Transactional;

/// Checks persisted Roles and Statements without runtime authorization filters.
@Transactional(readOnly = true)
public class DefaultAuthorizationProvisioningEvidence implements AuthorizationProvisioningEvidence {

    private final RoleCommandRepository roles;
    private final StatementCommandRepository statements;

    public DefaultAuthorizationProvisioningEvidence(RoleCommandRepository roles, StatementCommandRepository statements) {
        this.roles = roles;
        this.statements = statements;
    }

    @Override
    public boolean hasPersistedResources() {
        return this.roles.hasAny() || this.statements.hasAny();
    }
}
