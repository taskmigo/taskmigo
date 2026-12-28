package io.taskmigo.identity.provisioning.application;

import io.taskmigo.authorization.accessscope.application.api.AccessScopes;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.delegation.AccessDelegationException;
import io.taskmigo.authorization.delegation.application.api.AccessChangeGuard;
import io.taskmigo.organization.application.api.OrganizationException;
import io.taskmigo.organization.application.api.WorkOwnershipService;
import io.taskmigo.organization.model.OwnershipContext;
import java.util.List;

/// Refuses to change the access of an archived Organization, also when it was archived after the request was accepted.
public class ArchivedOrganizationAccessGuard implements AccessChangeGuard {

    private final WorkOwnershipService ownership;
    private final AccessScopes scopes;

    public ArchivedOrganizationAccessGuard(WorkOwnershipService ownership, AccessScopes scopes) {
        this.ownership = ownership;
        this.scopes = scopes;
    }

    @Override
    public void requireChangeable(AccessScope accessScope) {
        var organizationId = switch (accessScope.type()) {
            case INSTANCE -> null;
            case ORGANIZATION -> accessScope.id();
            case PROJECT -> this.scopes.organizationIds(List.of(accessScope.id())).get(accessScope.id());
        };
        if (organizationId == null) {
            return;
        }
        try {
            this.ownership.requireWritable(OwnershipContext.organization(organizationId));
        } catch (OrganizationException _) {
            throw new AccessDelegationException();
        }
    }
}
