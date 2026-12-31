package io.taskmigo.web.api.v0.ticket;

import io.taskmigo.organization.model.DefaultOrganization;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.web.security.accessscope.AccessScopeSelection;
import java.net.URI;
import java.util.UUID;

/// Names the address of created work, so that a client which follows it stays in the same Organization or Project.
final class WorkLocations {

    private WorkLocations() {}

    static URI of(OwnershipContext owner, String path) {
        UUID projectId = owner.projectId();
        String organization = AccessScopeSelection.ORGANIZATION + "=" + owner.organizationId();
        String selection =
            projectId != null
                ? "?" + organization + "&" + AccessScopeSelection.PROJECT + "=" + projectId
                : owner.organizationId().equals(DefaultOrganization.ID)
                  ? ""
                  : "?" + organization;
        return URI.create("/api/v0" + path + selection);
    }
}
