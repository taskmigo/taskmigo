package io.taskmigo.authorization.request.application.service;

import io.taskmigo.organization.application.api.OrganizationService;
import io.taskmigo.organization.application.api.ProjectService;
import io.taskmigo.organization.model.OwnershipContext;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Validates a selected owner before asking the caller's scope-aware authorization decision.
///
/// This resolver is not wired to request handling until the decision and all ACL reads are scope-aware.
final class ScopedOwnershipResolver {

    private final OrganizationService organizations;
    private final ProjectService projects;
    private final ScopeDecision decision;

    ScopedOwnershipResolver(OrganizationService organizations, ProjectService projects, ScopeDecision decision) {
        this.organizations = Objects.requireNonNull(organizations);
        this.projects = Objects.requireNonNull(projects);
        this.decision = Objects.requireNonNull(decision);
    }

    /// Returns an owner only when it exists, has the stated parent and is allowed for this operation.
    /// Missing, mismatched and denied selections all return empty; mutations of archived Projects are refused.
    Optional<OwnershipContext> resolve(
        UUID actorId,
        @Nullable UUID organizationId,
        @Nullable UUID projectId,
        boolean projectRequired,
        boolean mutation
    ) {
        Objects.requireNonNull(actorId);
        if (organizationId == null || (projectRequired && projectId == null)) {
            return Optional.empty();
        }
        if (this.organizations.find(organizationId).isEmpty()) {
            return Optional.empty();
        }
        if (projectId != null) {
            var project = this.projects.find(organizationId, projectId);
            if (project.isEmpty() || (mutation && !project.orElseThrow().active())) {
                return Optional.empty();
            }
        }
        OwnershipContext owner = new OwnershipContext(organizationId, projectId);
        return this.decision.allowed(actorId, owner) ? Optional.of(owner) : Optional.empty();
    }

    /// Checks the actor's current authorization for the exact owner and operation.
    @FunctionalInterface
    interface ScopeDecision {
        boolean allowed(UUID actorId, OwnershipContext owner);
    }
}
