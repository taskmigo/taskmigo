package io.taskmigo.web.api.v0.ticket;

import io.taskmigo.organization.model.DefaultOrganization;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.web.security.accessscope.AccessScopeSelection;
import java.net.URI;

/// Names the address of created work, so that a client which follows it stays in the same Organization.
final class WorkLocations {

    private WorkLocations() {}

    static URI of(OwnershipContext owner, String path) {
        String selection = owner.organizationId().equals(DefaultOrganization.ID)
            ? ""
            : "?" + AccessScopeSelection.ORGANIZATION + "=" + owner.organizationId();
        return URI.create("/api/v0" + path + selection);
    }
}
