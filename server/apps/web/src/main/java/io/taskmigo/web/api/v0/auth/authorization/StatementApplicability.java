package io.taskmigo.web.api.v0.auth.authorization;

import io.taskmigo.authorization.accessscope.application.api.AccessScopes;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.core.AuthorizationException;
import io.taskmigo.authorization.statement.Applicability;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.organization.application.api.OrganizationService;
import io.taskmigo.organization.application.api.ProjectService;
import io.taskmigo.organization.model.ProjectOrganizations;
import java.util.Collection;
import java.util.HashMap;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Component;

/// Translates where a Statement counts between requests, responses and the authorization module.
@Component
class StatementApplicability {

    private final OrganizationService organizations;
    private final ProjectService projects;
    private final AccessScopes scopes;

    StatementApplicability(OrganizationService organizations, ProjectService projects, AccessScopes scopes) {
        this.organizations = organizations;
        this.projects = projects;
        this.scopes = scopes;
    }

    /// Reads the choice for a new Statement, or null for the access scope that owns it.
    ///
    /// @throws AuthorizationException when the choice is incomplete or names something that does not exist
    @Nullable
    Applicability read(@Nullable AppliesToRequest request, AccessScope owner) {
        if (request == null) {
            return null;
        }
        boolean names = request.organizationId() != null || request.projectId() != null;
        return switch (request.kind()) {
            case "organization" -> this.organization(request, owner);
            case "project" -> this.project(request, owner);
            case "instance" -> alone(names, Applicability.exact(AccessScope.INSTANCE));
            case "every_organization" -> alone(names, Applicability.everyOf(AccessScope.Type.ORGANIZATION));
            case "every_project" -> alone(names, Applicability.everyOf(AccessScope.Type.PROJECT));
            default -> alone(names, Applicability.ALL);
        };
    }

    /// Finds what {@link AppliesTo} needs to describe the Statements.
    Map<UUID, UUID> organizationIds(Collection<StatementInfo> statements) {
        Set<UUID> projectIds = statements
            .stream()
            .map(statement -> statement.applicability().scope())
            .filter(Objects::nonNull)
            .filter(scope -> scope.type() == AccessScope.Type.PROJECT)
            .map(AccessScope::id)
            .collect(Collectors.toSet());
        Map<UUID, ProjectOrganizations> taking = this.projects.organizations(projectIds);
        Map<UUID, UUID> found = new HashMap<>(this.scopes.organizationIds(projectIds));
        // A Project is addressed under an Organization that takes part, and its first owner may have left.
        found.replaceAll((projectId, origin) -> {
            ProjectOrganizations participation = taking.get(projectId);
            return participation == null || participation.role(origin).isPresent()
                ? origin
                : participation.owners().stream().sorted().findFirst().orElse(origin);
        });
        return found;
    }

    private Applicability organization(AppliesToRequest request, AccessScope owner) {
        UUID id = request.organizationId();
        if (id == null || request.projectId() != null) {
            throw incomplete();
        }
        AccessScope scope = AccessScope.organization(id);
        // In an Organization or a Project no other choice is possible, so whether this one exists must not show.
        if (owner.isInstance() && (this.organizations.find(id).isEmpty() || !this.scopes.contains(scope))) {
            throw unknown();
        }
        return Applicability.exact(scope);
    }

    private Applicability project(AppliesToRequest request, AccessScope owner) {
        UUID organizationId = request.organizationId();
        UUID projectId = request.projectId();
        if (organizationId == null || projectId == null) {
            throw incomplete();
        }
        AccessScope scope = AccessScope.project(projectId);
        if (
            owner.isInstance() &&
            (this.projects.find(organizationId, projectId).isEmpty() || !this.scopes.contains(scope))
        ) {
            throw unknown();
        }
        return Applicability.exact(scope);
    }

    private static Applicability alone(boolean names, Applicability applicability) {
        if (names) {
            throw new AuthorizationException("appliesTo names an Organization or Project that its kind does not use");
        }
        return applicability;
    }

    private static AuthorizationException incomplete() {
        return new AuthorizationException("appliesTo must name the Organization, and the Project when it is for one");
    }

    private static AuthorizationException unknown() {
        return new AuthorizationException("appliesTo names an Organization or Project that does not exist");
    }
}
