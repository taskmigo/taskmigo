package io.taskmigo.authorization.subject.application;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.role.application.api.RoleService;
import io.taskmigo.authorization.statement.application.api.StatementService;
import io.taskmigo.authorization.subject.SubjectRef;
import io.taskmigo.authorization.subject.application.api.SubjectGrantAssignmentService;
import java.util.Collection;
import java.util.Set;
import java.util.UUID;
import org.springframework.transaction.annotation.Transactional;

/// Coordinates direct Subject grant replacement and reference validation.
@Transactional
public class DefaultSubjectGrantAssignmentService implements SubjectGrantAssignmentService {

    private final RoleService roles;
    private final StatementService statements;
    private final SubjectGrantRepository grants;

    public DefaultSubjectGrantAssignmentService(
        RoleService roles,
        StatementService statements,
        SubjectGrantRepository grants
    ) {
        this.roles = roles;
        this.statements = statements;
        this.grants = grants;
    }

    @Override
    public void setRoles(AccessScope accessScope, SubjectRef subject, Collection<UUID> roleIds) {
        Set<UUID> requested = Set.copyOf(roleIds);
        this.roles.requireRoles(accessScope, requested);
        this.grants.replaceRoles(accessScope, subject, requested);
    }

    @Override
    public void setStatements(AccessScope accessScope, SubjectRef subject, Collection<UUID> statementIds) {
        Set<UUID> requested = Set.copyOf(statementIds);
        this.statements.requireStatements(accessScope, requested);
        this.grants.replaceStatements(accessScope, subject, requested);
    }

    @Override
    public void removeAll(SubjectRef subject) {
        this.grants.removeAll(subject);
    }
}
