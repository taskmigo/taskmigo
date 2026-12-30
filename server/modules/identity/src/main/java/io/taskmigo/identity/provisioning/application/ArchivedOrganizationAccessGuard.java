package io.taskmigo.identity.provisioning.application;

import io.taskmigo.authorization.accessscope.application.api.AccessScopes;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.delegation.AccessDelegationException;
import io.taskmigo.authorization.delegation.application.api.AccessChangeGuard;
import io.taskmigo.organization.application.api.OrganizationException;
import io.taskmigo.organization.application.api.WorkOwnershipService;
import io.taskmigo.organization.model.OwnershipContext;
import java.util.List;
import java.util.UUID;

/// Refuses to change the access of an archived Organization or Project, also when it was archived after the request was
/// accepted.
public class ArchivedOrganizationAccessGuard implements AccessChangeGuard {

    private final WorkOwnershipService ownership;
    private final AccessScopes scopes;

    public ArchivedOrganizationAccessGuard(WorkOwnershipService ownership, AccessScopes scopes) {
        this.ownership = ownership;
        this.scopes = scopes;
    }

    @Override
    public void requireChangeable(AccessScope accessScope) {
        try {
            switch (accessScope.type()) {
                case INSTANCE -> {
                    // The Instance is never archived.
                }
                case ORGANIZATION -> this.ownership.requireWritable(OwnershipContext.organization(accessScope.id()));
                case PROJECT -> {
                    UUID organizationId = this.scopes.organizationIds(List.of(accessScope.id())).get(accessScope.id());
                    if (organizationId == null) {
                        throw new AccessDelegationException();
                    }
                    // #751: an archived Project refuses changes of its access too, also when it was archived meanwhile.
                    this.ownership.requireProjectChangeable(organizationId, accessScope.id());
                }
            }
        } catch (OrganizationException _) {
            throw new AccessDelegationException();
        }
    }
}
