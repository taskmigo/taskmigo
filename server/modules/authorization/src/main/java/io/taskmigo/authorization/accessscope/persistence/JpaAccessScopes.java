package io.taskmigo.authorization.accessscope.persistence;

import io.taskmigo.authorization.accessscope.application.api.AccessScopes;
import io.taskmigo.authorization.core.AccessScope;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/// Reads, registers and locks access scopes.
@Repository
public class JpaAccessScopes implements AccessScopes {

    private final AccessScopeRepository scopes;

    JpaAccessScopes(AccessScopeRepository scopes) {
        this.scopes = scopes;
    }

    @Transactional(readOnly = true)
    @Override
    public boolean contains(AccessScope accessScope) {
        return this.scopes.existsByIdAndType(accessScope.id(), accessScope.type());
    }

    @Transactional(readOnly = true)
    @Override
    public List<AccessScope> ownedByOrganizationsAndProjects() {
        return this.scopes
            .findAllByTypeNotOrderById(AccessScope.Type.INSTANCE)
            .stream()
            .map(AccessScopeEntity::accessScope)
            .toList();
    }

    @Transactional(readOnly = true)
    @Override
    public Map<UUID, UUID> organizationIds(Collection<UUID> projectIds) {
        return projectIds.isEmpty()
            ? Map.of()
            : this.scopes
                  .findAllByProjectIdIn(projectIds)
                  .stream()
                  .collect(Collectors.toMap(scope -> scope.id, scope -> Objects.requireNonNull(scope.organizationId)));
    }

    @Transactional
    @Override
    public boolean register(UUID organizationId, @Nullable UUID projectId) {
        AccessScope accessScope =
            projectId == null ? AccessScope.organization(organizationId) : AccessScope.project(projectId);
        if (this.contains(accessScope)) {
            return false;
        }
        this.scopes.saveAndFlush(new AccessScopeEntity(accessScope, organizationId, projectId));
        return true;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    @Override
    public void lock(AccessScope accessScope) {
        this.scopes
            .findLockedByIdAndType(accessScope.id(), accessScope.type())
            .orElseThrow(() -> new IllegalStateException("The access scope is not set up: " + accessScope));
    }
}
