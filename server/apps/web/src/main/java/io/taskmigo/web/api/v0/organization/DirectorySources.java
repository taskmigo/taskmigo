package io.taskmigo.web.api.v0.organization;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.AuthorizationRequest;
import io.taskmigo.authorization.request.application.api.AccessibleScopes;
import io.taskmigo.identity.affiliation.application.api.OrganizationDirectoryService.OrganizationSource;
import io.taskmigo.identity.affiliation.application.api.OrganizationDirectoryService.ProjectSource;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.organization.application.api.OrganizationService;
import io.taskmigo.organization.application.api.ProjectService;
import io.taskmigo.organization.model.OrganizationInfo;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.organization.model.ProjectInfo;
import io.taskmigo.organization.model.ProjectOrganizations;
import io.taskmigo.organization.model.ProjectRole;
import io.taskmigo.web.api.support.objectauthorization.ResolvedObjectAuthorization;
import io.taskmigo.web.api.support.objectauthorization.ScopedVisibility;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;

/// Finds the Organizations and Projects that a directory reads for one caller. The hierarchy says which are asked for,
/// and each decides for itself: what the caller may not list there is never loaded into the directory.
@Component
class DirectorySources {

    private static final String PEOPLE_PATH = "/api/v0/organization-people";
    private static final String PROJECTS_PATH = "/api/v0/projects";
    private static final String MEMBERS_PATH = "/api/v0/project-members";
    private static final String PEOPLE_OPERATION = "identity.users.people.list";

    private final OrganizationService organizations;
    private final ProjectService projects;
    private final AccessibleScopes accessible;
    private final ScopedVisibility visibility;

    DirectorySources(
        OrganizationService organizations,
        ProjectService projects,
        AccessibleScopes accessible,
        ScopedVisibility visibility
    ) {
        this.organizations = organizations;
        this.projects = projects;
        this.accessible = accessible;
        this.visibility = visibility;
    }

    Sources find(UUID rootId, boolean includeDescendants, JwtAuthenticationToken authentication) {
        Map<UUID, OrganizationInfo> asked = this.asked(rootId, includeDescendants);
        List<AccessScope> scopes = asked.keySet().stream().map(AccessScope::organization).toList();
        AuthorizationPrincipal principal = principal(authentication);
        List<OrganizationSource> people = new ArrayList<>();
        for (AccessScope scope : this.among(scopes, principal, PEOPLE_PATH)) {
            ResolvedObjectAuthorization<UserInfo> visible = this.visibility.of(
                authentication,
                scope,
                PEOPLE_PATH,
                PEOPLE_OPERATION
            );
            if (visible != null) {
                people.add(new OrganizationSource(scope.id(), visible.predicate()));
            }
        }
        Set<UUID> projectSources = this.among(scopes, principal, PROJECTS_PATH)
            .stream()
            .map(AccessScope::id)
            .collect(Collectors.toSet());
        Set<UUID> readable = new LinkedHashSet<>(people.stream().map(OrganizationSource::organizationId).toList());
        readable.addAll(projectSources);
        return new Sources(asked, readable, people, this.projectsOf(projectSources));
    }

    /// Returns the Projects of the sources whose members the caller may view.
    List<ProjectSource> members(Sources sources, JwtAuthenticationToken authentication) {
        List<ProjectSource> members = new ArrayList<>();
        List<AccessScope> scopes = sources
            .projects()
            .stream()
            .map(project -> AccessScope.project(project.info().id()))
            .toList();
        for (AccessScope scope : this.among(scopes, principal(authentication), MEMBERS_PATH)) {
            ResolvedObjectAuthorization<UserInfo> visible = this.visibility.of(
                authentication,
                scope,
                MEMBERS_PATH,
                PEOPLE_OPERATION
            );
            if (visible != null) {
                SourceProject project = sources.project(scope.id());
                members.add(
                    new ProjectSource(
                        OwnershipContext.project(project.info().organizationId(), scope.id()),
                        project.through().keySet(),
                        visible.predicate()
                    )
                );
            }
        }
        return members;
    }

    private Map<UUID, OrganizationInfo> asked(UUID rootId, boolean includeDescendants) {
        List<OrganizationInfo> all = this.organizations.list();
        Map<UUID, OrganizationInfo> byId = all
            .stream()
            .collect(Collectors.toMap(OrganizationInfo::id, Function.identity()));
        Map<UUID, List<OrganizationInfo>> children = all
            .stream()
            .filter(organization -> organization.parentId() != null)
            .collect(Collectors.groupingBy(organization -> Objects.requireNonNull(organization.parentId())));
        Map<UUID, OrganizationInfo> asked = new LinkedHashMap<>();
        List<UUID> next = new ArrayList<>(List.of(rootId));
        while (!next.isEmpty()) {
            UUID id = next.removeLast();
            OrganizationInfo organization = byId.get(id);
            if (organization != null && asked.put(id, organization) == null && includeDescendants) {
                children.getOrDefault(id, List.of()).forEach(child -> next.add(child.id()));
            }
        }
        return asked;
    }

    private Map<UUID, SourceProject> projectsOf(Set<UUID> sourceIds) {
        Map<UUID, ProjectInfo> found = new LinkedHashMap<>();
        sourceIds.forEach(id -> this.projects.list(id).forEach(project -> found.put(project.id(), project)));
        Map<UUID, ProjectOrganizations> taking = this.projects.organizations(found.keySet());
        Map<UUID, SourceProject> listed = new LinkedHashMap<>();
        found.values().forEach(project -> {
            Map<UUID, ProjectRole> through = new HashMap<>(Objects.requireNonNull(taking.get(project.id())).roles());
            through.keySet().retainAll(sourceIds);
            // An Organization can have left since its list was read.
            if (!through.isEmpty()) {
                listed.put(project.id(), new SourceProject(project, through));
            }
        });
        return listed;
    }

    private List<AccessScope> among(Collection<AccessScope> scopes, AuthorizationPrincipal principal, String path) {
        return this.accessible.among(scopes, principal, List.of(new AuthorizationRequest("GET", path, Map.of())));
    }

    private static AuthorizationPrincipal principal(JwtAuthenticationToken authentication) {
        String username = authentication.getToken().getClaimAsString("principal_username");
        return new AuthorizationPrincipal(
            UUID.fromString(Objects.requireNonNull(authentication.getToken().getClaimAsString("user_id"))),
            username == null ? authentication.getName() : username
        );
    }

    /// A Project that the caller sees through at least one source.
    record SourceProject(ProjectInfo info, Map<UUID, ProjectRole> through) {}

    /// What the caller may read of the Organizations that the directory asks for.
    ///
    /// @param asked the Organization of the directory and, when asked, those below it
    /// @param readable those of them of which the caller may list people or Projects
    static final class Sources {

        private final Map<UUID, OrganizationInfo> asked;
        private final Set<UUID> readable;
        private final List<OrganizationSource> people;
        private final Map<UUID, SourceProject> projects;

        private Sources(
            Map<UUID, OrganizationInfo> asked,
            Set<UUID> readable,
            List<OrganizationSource> people,
            Map<UUID, SourceProject> projects
        ) {
            this.asked = asked;
            this.readable = readable;
            this.people = List.copyOf(people);
            this.projects = projects;
        }

        Set<UUID> readable() {
            return this.readable;
        }

        List<OrganizationSource> people() {
            return this.people;
        }

        Collection<SourceProject> projects() {
            return this.projects.values();
        }

        SourceProject project(UUID id) {
            return Objects.requireNonNull(this.projects.get(id));
        }

        OrganizationDirectoryController.SourceResponse organization(UUID id) {
            OrganizationInfo organization = Objects.requireNonNull(this.asked.get(id));
            return new OrganizationDirectoryController.SourceResponse(
                organization.id(),
                organization.key(),
                organization.name(),
                !organization.active()
            );
        }
    }
}
