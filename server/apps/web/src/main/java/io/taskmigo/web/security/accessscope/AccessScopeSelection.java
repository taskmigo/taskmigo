package io.taskmigo.web.security.accessscope;

import io.taskmigo.authorization.accessscope.application.api.AccessScopes;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.organization.application.api.OrganizationService;
import io.taskmigo.organization.application.api.ProjectService;
import io.taskmigo.organization.application.api.WorkOwnershipService;
import io.taskmigo.organization.model.DefaultOrganization;
import io.taskmigo.organization.model.OwnershipContext;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Component;

/// Finds the access scope that a request selects, before any rule is asked.
///
/// The result is empty when the request must be refused. The reason stays unknown to the caller, because it would tell
/// whether an Organization or a Project exists.
@Component
public class AccessScopeSelection {

    /// The query parameters that select an access scope.
    public static final String ORGANIZATION = "organizationId";
    public static final String PROJECT = "projectId";

    private static final Set<String> READING_METHODS = Set.of("GET", "HEAD");

    private final OrganizationService organizations;
    private final ProjectService projects;
    private final AccessScopes scopes;
    private final WorkOwnershipService ownership;

    AccessScopeSelection(
        OrganizationService organizations,
        ProjectService projects,
        AccessScopes scopes,
        WorkOwnershipService ownership
    ) {
        this.organizations = organizations;
        this.projects = projects;
        this.scopes = scopes;
        this.ownership = ownership;
    }

    /// Reads the selection from the query of a request.
    ///
    /// It reads the query itself, because asking the server for a parameter could consume the body.
    public Optional<AccessScope> select(@Nullable String query, ScopeSupport support, String method) {
        List<String> organizationIds = new ArrayList<>();
        List<String> projectIds = new ArrayList<>();
        try {
            for (String pair : query == null ? List.<String>of() : List.of(query.split("&"))) {
                int separator = pair.indexOf('=');
                String name = decode(separator < 0 ? pair : pair.substring(0, separator));
                String value = separator < 0 ? "" : decode(pair.substring(separator + 1));
                if (name.equals(ORGANIZATION)) {
                    organizationIds.add(value);
                } else if (name.equals(PROJECT)) {
                    projectIds.add(value);
                }
            }
        } catch (IllegalArgumentException _) {
            return Optional.empty();
        }
        if (organizationIds.size() > 1 || projectIds.size() > 1) {
            return Optional.empty();
        }
        return this.resolve(
            organizationIds.isEmpty() ? null : organizationIds.getFirst(),
            projectIds.isEmpty() ? null : projectIds.getFirst(),
            support,
            method
        );
    }

    /// Finds the access scope with the given identities. Without any, work is in the default Organization and everything
    /// else in the Instance.
    public Optional<AccessScope> resolve(
        @Nullable String organizationId,
        @Nullable String projectId,
        ScopeSupport support,
        String method
    ) {
        if (organizationId == null && projectId == null) {
            return switch (support) {
                case NONE, OPTIONAL, OPTIONAL_READING -> Optional.of(AccessScope.INSTANCE);
                case REQUIRED -> Optional.empty();
                case WORK -> Optional.of(AccessScope.organization(DefaultOrganization.ID));
            };
        }
        if (support == ScopeSupport.NONE || organizationId == null) {
            return Optional.empty();
        }
        boolean work = support == ScopeSupport.WORK;
        // The Ticket module itself refuses to change archived work, because it can tell the caller why.
        boolean archivedToo = work || support == ScopeSupport.OPTIONAL_READING || READING_METHODS.contains(method);
        return identity(organizationId)
            .flatMap(organization ->
                projectId == null
                    ? this.organization(organization, archivedToo)
                    : identity(projectId).flatMap(project -> this.project(organization, project, archivedToo))
            )
            .filter(this.scopes::contains);
    }

    private Optional<AccessScope> organization(UUID organizationId, boolean archivedToo) {
        return this.organizations
            .find(organizationId)
            .filter(organization -> archivedToo || organization.active())
            .map(organization -> AccessScope.organization(organization.id()));
    }

    private Optional<AccessScope> project(UUID organizationId, UUID projectId, boolean archivedToo) {
        // Any Organization that takes part names the Project, also an archived one. Whether the Project accepts changes
        // depends on its own state and on its owners, not on the Organization in the address.
        return this.organizations.find(organizationId).flatMap(_ ->
            this.projects
                .find(organizationId, projectId)
                .filter(
                    project ->
                        archivedToo ||
                        this.ownership.isWritable(OwnershipContext.project(project.organizationId(), project.id()))
                )
                .map(project -> AccessScope.project(project.id()))
        );
    }

    /// Accepts only the canonical form, because the parser of Java also accepts shortened ones.
    private static Optional<UUID> identity(String value) {
        try {
            UUID id = UUID.fromString(value);
            return id.toString().equalsIgnoreCase(value) ? Optional.of(id) : Optional.empty();
        } catch (IllegalArgumentException _) {
            return Optional.empty();
        }
    }

    private static String decode(String value) {
        return URLDecoder.decode(value, StandardCharsets.UTF_8);
    }
}
