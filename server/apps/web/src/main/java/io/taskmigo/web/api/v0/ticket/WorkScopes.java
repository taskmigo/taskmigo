package io.taskmigo.web.api.v0.ticket;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.organization.model.OwnershipContext;
import java.util.UUID;

/// Names the access scope in which the work of an owner is decided.
final class WorkScopes {

    private WorkScopes() {}

    static AccessScope of(OwnershipContext owner) {
        UUID projectId = owner.projectId();
        return projectId == null ? AccessScope.organization(owner.organizationId()) : AccessScope.project(projectId);
    }
}
