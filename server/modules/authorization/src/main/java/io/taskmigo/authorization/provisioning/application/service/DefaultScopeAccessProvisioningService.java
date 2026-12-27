package io.taskmigo.authorization.provisioning.application.service;

import io.taskmigo.authorization.accessscope.application.api.AccessScopes;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.provisioning.application.api.AuthorizationProvisioningService;
import io.taskmigo.authorization.provisioning.application.api.ScopeAccessProvisioningService;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.transaction.annotation.Transactional;

/// Applies the managed administrator Role to access scopes through the same provisioning as that of the Instance.
@Transactional
public class DefaultScopeAccessProvisioningService implements ScopeAccessProvisioningService {

    private final AccessScopes scopes;
    private final AuthorizationProvisioningService authorization;

    public DefaultScopeAccessProvisioningService(AccessScopes scopes, AuthorizationProvisioningService authorization) {
        this.scopes = scopes;
        this.authorization = authorization;
    }

    @Override
    public ScopeAccess setUp(UUID organizationId, @Nullable UUID projectId) {
        AccessScope accessScope =
            projectId == null ? AccessScope.organization(organizationId) : AccessScope.project(projectId);
        boolean created = this.scopes.register(organizationId, projectId);
        return new ScopeAccess(accessScope, created, this.restore(accessScope));
    }

    @Override
    public void restoreAll() {
        this.scopes.ownedByOrganizationsAndProjects().forEach(this::restore);
    }

    private UUID restore(AccessScope accessScope) {
        ScopeAdministratorTemplate template = ScopeAdministratorTemplate.of(accessScope.type());
        List<UUID> statementIds = template
            .statements()
            .stream()
            .map(definition -> this.authorization.reconcileStatement(accessScope, definition).id())
            .toList();
        return this.authorization
            .reconcileRole(accessScope, template.code(), template.displayName(), template.description(), statementIds)
            .id();
    }
}
