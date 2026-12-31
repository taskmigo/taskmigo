package io.taskmigo.web.api.v0.ticket;

import io.taskmigo.organization.model.DefaultOrganization;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.web.security.accessscope.AccessScopeSelection;
import java.net.URI;
import java.util.Objects;
import java.util.UUID;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

/// Names the address of created work, so that a client which follows it stays in the same Organization or Project.
final class WorkLocations {

    private WorkLocations() {}

    static URI of(OwnershipContext owner, String path) {
        UUID projectId = owner.projectId();
        String selection;
        if (projectId != null) {
            // A Project can be shared, so the Organization is the one that the request named.
            selection =
                "?" +
                AccessScopeSelection.ORGANIZATION +
                "=" +
                selectedOrganization() +
                "&" +
                AccessScopeSelection.PROJECT +
                "=" +
                projectId;
        } else {
            selection = owner.organizationId().equals(DefaultOrganization.ID)
                ? ""
                : "?" + AccessScopeSelection.ORGANIZATION + "=" + owner.organizationId();
        }
        return URI.create("/api/v0" + path + selection);
    }

    /// Reads the selection of the current request, which was checked before the request was decided.
    private static UUID selectedOrganization() {
        ServletRequestAttributes attributes =
            (ServletRequestAttributes) RequestContextHolder.currentRequestAttributes();
        return UUID.fromString(
            Objects.requireNonNull(attributes.getRequest().getParameter(AccessScopeSelection.ORGANIZATION))
        );
    }
}
