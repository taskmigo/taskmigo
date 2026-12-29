package io.taskmigo.authorization.delegation.persistence;

import io.taskmigo.authorization.accessscope.application.api.AccessScopes;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.delegation.AccessState;
import io.taskmigo.authorization.delegation.application.api.AccessChangeGuard;
import io.taskmigo.authorization.delegation.application.api.AccessInventory;
import io.taskmigo.authorization.embeddedlanguage.AuthorizationEmbeddedLanguageSchemas;
import io.taskmigo.authorization.role.application.RoleEffectiveStatementRepository;
import io.taskmigo.authorization.role.application.RoleHierarchyRepository;
import io.taskmigo.authorization.role.application.RoleQueryRepository;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.authorization.statement.application.StatementQueryRepository;
import io.taskmigo.authorization.subject.SubjectRef;
import io.taskmigo.authorization.subject.application.SubjectGrantRepository;
import io.taskmigo.authorization.subject.application.resolution.EffectiveSubjectResolver;
import io.taskmigo.authorization.subject.domain.SubjectGrants;
import io.taskmigo.authorization.ui.application.api.UiResourceCatalog;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/// Resolves access with the same grants and hierarchies as request authorization, but inside the running change.
@Service
@Transactional(propagation = Propagation.MANDATORY)
public class JpaAccessInventory implements AccessInventory {

    private final AccessScopes scopes;
    private final EffectiveSubjectResolver subjects;
    private final SubjectGrantRepository grants;
    private final RoleEffectiveStatementRepository roles;
    private final RoleQueryRepository roleQueries;
    private final RoleHierarchyRepository roleHierarchies;
    private final StatementQueryRepository statements;
    private final ObjectProvider<AccessChangeGuard> guards;
    private final ObjectProvider<UiResourceCatalog> uiResources;

    JpaAccessInventory(
        AccessScopes scopes,
        EffectiveSubjectResolver subjects,
        SubjectGrantRepository grants,
        RoleEffectiveStatementRepository roles,
        RoleQueryRepository roleQueries,
        RoleHierarchyRepository roleHierarchies,
        StatementQueryRepository statements,
        ObjectProvider<AccessChangeGuard> guards,
        ObjectProvider<UiResourceCatalog> uiResources
    ) {
        this.scopes = scopes;
        this.subjects = subjects;
        this.grants = grants;
        this.roles = roles;
        this.roleQueries = roleQueries;
        this.roleHierarchies = roleHierarchies;
        this.statements = statements;
        this.guards = guards;
        this.uiResources = uiResources;
    }

    @Override
    public void lock(AccessScope accessScope) {
        this.scopes.lock(accessScope);
        // Asked after the lock, because the owner of the scope can change while the change waits for it.
        this.guards.orderedStream().forEach(guard -> guard.requireChangeable(accessScope));
    }

    @Override
    public AccessState ofRole(AccessScope accessScope, UUID roleId) {
        boolean used = this.grants.anySubjectHasRole(roleId) || this.roleHierarchies.hasParent(roleId);
        AccessState state = this.state(Set.of(roleId), Set.of());
        Map<UUID, String> others = new HashMap<>(state.roles());
        others.remove(roleId);
        return this.held(accessScope, new AccessState(others, state.statements(), true), used);
    }

    @Override
    public AccessState ofStatement(UUID statementId) {
        boolean held = this.roleQueries.anyRoleHas(statementId) || this.grants.anySubjectHasStatement(statementId);
        return held
            ? this.statements
                  .findByIds(Set.of(statementId))
                  .stream()
                  .findFirst()
                  .map(AccessState::of)
                  .orElse(AccessState.NOTHING)
            : AccessState.NOTHING;
    }

    @Override
    public AccessState ofGroup(AccessScope accessScope, SubjectRef group) {
        AccessState state = this.state(this.subjects.expandGroups(Set.of(group.id())));
        return this.held(accessScope, state, this.subjects.isGroupUsed(group.id()));
    }

    @Override
    public AccessState ofUser(UUID userId) {
        return this.renamed(this.state(this.subjects.resolve(userId)));
    }

    /// Those who have a Role or Group may have more than it gives them. A condition may also ask for the Roles of a Role
    /// or Group that nobody has, by its identity.
    private AccessState held(AccessScope accessScope, AccessState state, boolean used) {
        List<StatementInfo> conditions = this.statements
            .askingForRoles(accessScope)
            .stream()
            .filter(statement -> used || asksForRolesOfRolesOrGroups(statement.policy()))
            .toList();
        return this.renamed(new AccessState(state.roles(), state.statements(), !used, conditions));
    }

    private AccessState renamed(AccessState state) {
        return state.withEarlierNames(this.uiResources.getIfAvailable(() -> UiResourceCatalog.NONE).earlierNames());
    }

    private static boolean asksForRolesOfRolesOrGroups(String condition) {
        return (
            condition.contains(AuthorizationEmbeddedLanguageSchemas.ROLES_OF_ROLES) ||
            condition.contains(AuthorizationEmbeddedLanguageSchemas.ROLES_OF_GROUPS)
        );
    }

    private AccessState state(Set<SubjectRef> effective) {
        Set<UUID> roleIds = new HashSet<>();
        Set<UUID> statementIds = new HashSet<>();
        for (SubjectRef subject : effective) {
            SubjectGrants direct = this.grants.load(subject);
            roleIds.addAll(direct.roleIds());
            statementIds.addAll(direct.statementIds());
        }
        return this.state(roleIds, statementIds);
    }

    private AccessState state(Set<UUID> roleIds, Collection<UUID> directStatementIds) {
        Set<UUID> statementIds = new HashSet<>(directStatementIds);
        statementIds.addAll(this.roles.statementIdsForRoles(roleIds));
        List<StatementInfo> infos = statementIds.isEmpty() ? List.of() : this.statements.findByIds(statementIds);
        return new AccessState(
            this.roles.codesByRole(roleIds),
            infos.stream().collect(Collectors.toMap(StatementInfo::id, Function.identity())),
            true
        );
    }
}
