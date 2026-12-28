package io.taskmigo.authorization.subject.persistence;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.role.application.RoleQueryRepository;
import io.taskmigo.authorization.statement.application.StatementQueryRepository;
import io.taskmigo.authorization.subject.SubjectRef;
import io.taskmigo.authorization.subject.application.SubjectGrantRepository;
import io.taskmigo.authorization.subject.domain.SubjectGrants;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

/// Implements direct Subject grant persistence with JPA bindings.
@Service
public class JpaSubjectGrantOperations implements SubjectGrantRepository {

    private final SubjectRoleBindingRepository roleBindings;
    private final SubjectStatementBindingRepository statementBindings;
    private final RoleQueryRepository roles;
    private final StatementQueryRepository statements;

    public JpaSubjectGrantOperations(
        SubjectRoleBindingRepository roleBindings,
        SubjectStatementBindingRepository statementBindings,
        RoleQueryRepository roles,
        StatementQueryRepository statements
    ) {
        this.roleBindings = roleBindings;
        this.statementBindings = statementBindings;
        this.roles = roles;
        this.statements = statements;
    }

    @Override
    public SubjectGrants load(SubjectRef subject) {
        return new SubjectGrants(subject, this.roleIds(subject), this.statementIds(subject));
    }

    @Override
    public SubjectGrants load(AccessScope accessScope, SubjectRef subject) {
        SubjectGrants everywhere = this.load(subject);
        return new SubjectGrants(
            subject,
            this.roles.owned(accessScope, everywhere.roleIds()),
            this.statements.owned(accessScope, everywhere.statementIds())
        );
    }

    @Override
    public Set<UUID> roleIdsOf(Collection<SubjectRef> subjects) {
        Map<String, List<UUID>> idsByType = subjects
            .stream()
            .collect(Collectors.groupingBy(SubjectRef::type, Collectors.mapping(SubjectRef::id, Collectors.toList())));
        return idsByType
            .entrySet()
            .stream()
            .flatMap(entry ->
                this.roleBindings.findAllBySubjectTypeAndSubjectIdIn(entry.getKey(), entry.getValue()).stream()
            )
            .map(SubjectRoleBindingEntity::roleId)
            .collect(Collectors.toUnmodifiableSet());
    }

    @Override
    public Map<UUID, Set<UUID>> roleIdsBySubject(AccessScope accessScope, String subjectType) {
        return this.roleBindings
            .findAllBySubjectTypeAndRoleIdIn(subjectType, this.roles.ownedBy(accessScope))
            .stream()
            .collect(
                Collectors.groupingBy(
                    SubjectRoleBindingEntity::subjectId,
                    Collectors.mapping(SubjectRoleBindingEntity::roleId, Collectors.toSet())
                )
            );
    }

    @Override
    public boolean anySubjectHasRole(UUID roleId) {
        return this.roleBindings.existsByRoleId(roleId);
    }

    @Override
    public boolean anySubjectHasStatement(UUID statementId) {
        return this.statementBindings.existsByStatementId(statementId);
    }

    @Override
    public void replaceRoles(AccessScope accessScope, SubjectRef subject, Set<UUID> roleIds) {
        Set<UUID> current = this.load(accessScope, subject).roleIds();
        List<UUID> removed = without(current, roleIds);
        if (!removed.isEmpty()) {
            this.roleBindings.deleteAllBySubjectTypeAndSubjectIdAndRoleIdIn(subject.type(), subject.id(), removed);
        }
        this.roleBindings.saveAll(
            without(roleIds, current)
                .stream()
                .map(roleId -> new SubjectRoleBindingEntity(UUID.randomUUID(), subject, roleId))
                .toList()
        );
    }

    @Override
    public void replaceStatements(AccessScope accessScope, SubjectRef subject, Set<UUID> statementIds) {
        Set<UUID> current = this.load(accessScope, subject).statementIds();
        List<UUID> removed = without(current, statementIds);
        if (!removed.isEmpty()) {
            this.statementBindings.deleteAllBySubjectTypeAndSubjectIdAndStatementIdIn(
                subject.type(),
                subject.id(),
                removed
            );
        }
        this.statementBindings.saveAll(
            without(statementIds, current)
                .stream()
                .map(statementId -> new SubjectStatementBindingEntity(UUID.randomUUID(), subject, statementId))
                .toList()
        );
    }

    @Override
    public void removeAll(SubjectRef subject) {
        this.roleBindings.deleteAllBySubjectTypeAndSubjectId(subject.type(), subject.id());
        this.statementBindings.deleteAllBySubjectTypeAndSubjectId(subject.type(), subject.id());
    }

    private static List<UUID> without(Set<UUID> ids, Set<UUID> excluded) {
        return ids
            .stream()
            .filter(id -> !excluded.contains(id))
            .toList();
    }

    private Set<UUID> roleIds(SubjectRef subject) {
        return this.roleBindings
            .findAllBySubjectTypeAndSubjectId(subject.type(), subject.id())
            .stream()
            .map(SubjectRoleBindingEntity::roleId)
            .collect(Collectors.toUnmodifiableSet());
    }

    private Set<UUID> statementIds(SubjectRef subject) {
        return this.statementBindings
            .findAllBySubjectTypeAndSubjectId(subject.type(), subject.id())
            .stream()
            .map(SubjectStatementBindingEntity::statementId)
            .collect(Collectors.toUnmodifiableSet());
    }
}
