package io.taskmigo.authorization.request.persistence;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatement;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatementResolver;
import io.taskmigo.authorization.request.application.resolution.HeldStatementResolver;
import io.taskmigo.authorization.role.application.RoleEffectiveStatementRepository;
import io.taskmigo.authorization.statement.persistence.StatementEntity;
import io.taskmigo.authorization.statement.persistence.StatementRepository;
import io.taskmigo.authorization.subject.SubjectRef;
import io.taskmigo.authorization.subject.application.SubjectGrantRepository;
import io.taskmigo.authorization.subject.application.resolution.EffectiveSubjectResolver;
import io.taskmigo.authorization.subject.domain.SubjectGrants;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/// Resolves authoritative effective Statements through bounded persistence reads after resolving opaque subjects.
@Service
public class JpaEffectiveStatementResolver implements EffectiveStatementResolver, HeldStatementResolver {

    private final EffectiveSubjectResolver subjects;
    private final SubjectGrantRepository grants;
    private final RoleEffectiveStatementRepository roles;
    private final StatementRepository statements;

    JpaEffectiveStatementResolver(
        EffectiveSubjectResolver subjects,
        SubjectGrantRepository grants,
        RoleEffectiveStatementRepository roles,
        StatementRepository statements
    ) {
        this.subjects = subjects;
        this.grants = grants;
        this.roles = roles;
        this.statements = statements;
    }

    /// Resolves direct subject Statements plus Statements reachable through bound Roles.
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ, propagation = Propagation.REQUIRES_NEW)
    @Override
    public List<EffectiveStatement> resolve(UUID principalId, AccessScope accessScope) {
        return this.resolveEntities(principalId)
            .stream()
            .map(StatementEntity::info)
            .filter(statement -> statement.applicability().covers(accessScope))
            .map(EffectiveStatement::new)
            .toList();
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ, propagation = Propagation.REQUIRES_NEW)
    @Override
    public List<EffectiveStatement> resolveEverywhere(UUID userId) {
        return this.resolveEntities(userId).stream().map(StatementEntity::info).map(EffectiveStatement::new).toList();
    }

    private List<StatementEntity> resolveEntities(UUID principalId) {
        Set<SubjectRef> effectiveSubjects = this.subjects.resolve(principalId);
        Set<UUID> statementIds = new HashSet<>();
        Set<UUID> roleIds = new HashSet<>();
        for (SubjectRef subject : effectiveSubjects) {
            SubjectGrants directGrants = this.grants.load(subject);
            statementIds.addAll(directGrants.statementIds());
            roleIds.addAll(directGrants.roleIds());
        }

        statementIds.addAll(this.roles.statementIdsForRoles(roleIds));
        if (statementIds.isEmpty()) {
            return List.of();
        }
        return this.statements
            .findAllByIdIn(statementIds)
            .stream()
            .sorted((left, right) -> left.id().compareTo(right.id()))
            .toList();
    }
}
