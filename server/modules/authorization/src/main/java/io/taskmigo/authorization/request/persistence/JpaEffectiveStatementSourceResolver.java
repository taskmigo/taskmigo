package io.taskmigo.authorization.request.persistence;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.request.AssumedAccess;
import io.taskmigo.authorization.request.StatementSource;
import io.taskmigo.authorization.request.StatementSource.Grant;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatementSourceResolver;
import io.taskmigo.authorization.role.application.RoleEffectiveStatementRepository;
import io.taskmigo.authorization.role.application.RoleEffectiveStatementRepository.ReachableRole;
import io.taskmigo.authorization.statement.persistence.StatementEntity;
import io.taskmigo.authorization.statement.persistence.StatementRepository;
import io.taskmigo.authorization.subject.SubjectRef;
import io.taskmigo.authorization.subject.application.SubjectGrantRepository;
import io.taskmigo.authorization.subject.application.resolution.EffectiveSubjectPathResolver;
import io.taskmigo.authorization.subject.domain.SubjectGrants;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeMap;
import java.util.UUID;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/// Resolves effective Statements with their grant paths for people who inspect access.
@Service
public class JpaEffectiveStatementSourceResolver implements EffectiveStatementSourceResolver {

    private final EffectiveSubjectPathResolver subjects;
    private final SubjectGrantRepository grants;
    private final RoleEffectiveStatementRepository roles;
    private final StatementRepository statements;

    JpaEffectiveStatementSourceResolver(
        EffectiveSubjectPathResolver subjects,
        SubjectGrantRepository grants,
        RoleEffectiveStatementRepository roles,
        StatementRepository statements
    ) {
        this.subjects = subjects;
        this.grants = grants;
        this.roles = roles;
        this.statements = statements;
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ, propagation = Propagation.REQUIRES_NEW)
    @Override
    public Resolution resolve(
        AccessScope accessScope,
        UUID userId,
        @Nullable AssumedAccess assumed,
        Collection<UUID> candidateRoleIds
    ) {
        Set<AccessScope> relevant = new HashSet<>(List.of(AccessScope.INSTANCE, accessScope));
        List<EffectiveSubjectPathResolver.Path> paths = (
            assumed == null ? this.subjects.paths(userId) : this.subjects.assumedPaths(userId, assumed.groupIds())
        )
            .stream()
            .filter(path ->
                path.through().stream().map(EffectiveSubjectPathResolver.Step::accessScope).allMatch(relevant::contains)
            )
            .toList();
        Map<SubjectRef, SubjectGrants> bySubject = new HashMap<>();
        for (EffectiveSubjectPathResolver.Path path : paths) {
            // Only the path of the user itself goes through nothing.
            bySubject.computeIfAbsent(path.subject(), subject ->
                assumed != null && path.through().isEmpty()
                    ? new SubjectGrants(subject, assumed.roleIds(), Set.of())
                    : this.load(subject, relevant)
            );
        }
        Set<UUID> grantedRoleIds = bySubject
            .values()
            .stream()
            .flatMap(direct -> direct.roleIds().stream())
            .collect(Collectors.toSet());
        Map<UUID, List<ReachableRole>> reachable = this.roles.reachableRoles(grantedRoleIds);

        Map<UUID, List<StatementSource>> sources = new LinkedHashMap<>();
        List<StatementSource> candidates = new ArrayList<>();
        Map<UUID, Grant> heldRoles = new TreeMap<>();
        Map<UUID, Grant> heldGroups = new TreeMap<>();
        for (EffectiveSubjectPathResolver.Path path : paths) {
            SubjectGrants direct = Objects.requireNonNull(bySubject.get(path.subject()));
            List<Grant> through = path
                .through()
                .stream()
                .map(step -> new Grant(step.id(), step.name()))
                .toList();
            through.forEach(group -> heldGroups.put(group.id(), group));
            direct.statementIds().forEach(id -> add(sources, id, new StatementSource(null, null, through)));
            for (UUID grantedRoleId : direct.roleIds()) {
                for (ReachableRole role : reachable.getOrDefault(grantedRoleId, List.of())) {
                    StatementSource source = source(role, through);
                    heldRoles.put(role.id(), new Grant(role.id(), role.name()));
                    role.statementIds().forEach(id -> add(sources, id, source));
                    if (candidateRoleIds.contains(role.id())) {
                        candidates.add(source);
                    }
                }
            }
        }
        List<Grant> roles = List.copyOf(heldRoles.values());
        List<Grant> groups = List.copyOf(heldGroups.values());
        if (sources.isEmpty()) {
            return new Resolution(List.of(), candidates, roles, groups);
        }
        List<SourcedStatement> resolved = this.statements
            .findAllByIdIn(sources.keySet())
            .stream()
            .sorted(Comparator.comparing(StatementEntity::id))
            .map(StatementEntity::info)
            .filter(statement -> statement.applicability().covers(accessScope))
            .map(statement -> new SourcedStatement(statement, sources.getOrDefault(statement.id(), List.of())))
            .toList();
        return new Resolution(resolved, candidates, roles, groups);
    }

    private SubjectGrants load(SubjectRef subject, Set<AccessScope> relevant) {
        Set<UUID> roleIds = new HashSet<>();
        Set<UUID> statementIds = new HashSet<>();
        for (AccessScope accessScope : relevant) {
            SubjectGrants grants = this.grants.load(accessScope, subject);
            roleIds.addAll(grants.roleIds());
            statementIds.addAll(grants.statementIds());
        }
        return new SubjectGrants(subject, roleIds, statementIds);
    }

    private static StatementSource source(ReachableRole role, List<Grant> groups) {
        Grant inheritedBy = role.inherited() ? new Grant(role.grantedId(), role.grantedName()) : null;
        return new StatementSource(new Grant(role.id(), role.name()), inheritedBy, groups);
    }

    private static void add(Map<UUID, List<StatementSource>> sources, UUID statementId, StatementSource source) {
        sources.computeIfAbsent(statementId, _ -> new ArrayList<>()).add(source);
    }
}
