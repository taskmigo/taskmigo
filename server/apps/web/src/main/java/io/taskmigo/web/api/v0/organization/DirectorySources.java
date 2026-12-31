package io.taskmigo.web.api.v0.organization;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.authorization.request.AuthorizationContext;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.AuthorizationRequest;
import io.taskmigo.authorization.request.application.api.AccessibleScopes;
import io.taskmigo.foundation.OffsetPage;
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
import io.taskmigo.web.api.support.objectauthorization.ObjectAuthorizationResolver;
import io.taskmigo.web.api.support.objectauthorization.ResolvedObjectAuthorization;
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
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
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
    private final ObjectAuthorizationResolver objects;

    DirectorySources(
        OrganizationService organizations,
        ProjectService projects,
        AccessibleScopes accessible,
        ObjectAuthorizationResolver objects
    ) {
        this.organizations = organizations;
        this.projects = projects;
        this.accessible = accessible;
        this.objects = objects;
    }

    Sources find(UUID rootId, boolean includeDescendants, JwtAuthenticationToken authentication) {
        Map<UUID, OrganizationInfo> asked = this.asked(rootId, includeDescendants);
        List<AccessScope> scopes = asked.keySet().stream().map(AccessScope::organization).toList();
        AuthorizationPrincipal principal = principal(authentication);
        Map<AccessScope, AuthorizationContext> people = this.granted(scopes, principal, PEOPLE_PATH);
        Set<UUID> projectSources = this.granted(scopes, principal, PROJECTS_PATH)
            .keySet()
            .stream()
            .map(AccessScope::id)
            .collect(Collectors.toCollection(LinkedHashSet::new));
        return new Sources(asked, people, projectSources);
    }

    /// Returns the Organizations whose people the caller may list, with whom each one shows.
    List<OrganizationSource> people(Sources sources) {
        return sources.people
            .entrySet()
            .stream()
            .map(entry -> new OrganizationSource(entry.getKey().id(), this.visible(entry.getValue())))
            .toList();
    }

    /// Returns the Projects seen through a source whose members the caller's Statements can open. Only those are
    /// loaded, because most callers have access in few of the Projects of a hierarchy.
    Map<UUID, SourceProject> memberCandidates(Sources sources, JwtAuthenticationToken authentication) {
        Set<UUID> named = this.accessible.candidates(
            AccessScope.Type.PROJECT,
            principal(authentication),
            List.of(new AuthorizationRequest("GET", MEMBERS_PATH, Map.of()))
        );
        if (sources.projectSources.isEmpty() || (named != null && named.isEmpty())) {
            return Map.of();
        }
        List<ProjectInfo> found =
            named == null ? this.projects.listOf(sources.projectSources) : this.projects.listAmong(named);
        return this.through(found, sources);
    }

    /// Returns a page of those Projects by name.
    ///
    /// @param organizationId the one source to keep, or null for all
    OffsetPage<SourceProject> projects(
        Sources sources,
        @Nullable UUID organizationId,
        @Nullable String search,
        int page,
        int perPage
    ) {
        Set<UUID> asked = sources.projectSources;
        if (organizationId != null) {
            asked = asked.contains(organizationId) ? Set.of(organizationId) : Set.of();
        }
        OffsetPage<ProjectInfo> found = this.projects.search(asked, search, page, perPage);
        Map<UUID, SourceProject> listed = this.through(found.items(), sources);
        return new OffsetPage<>(
            found
                .items()
                .stream()
                .flatMap(project -> Stream.ofNullable(listed.get(project.id())))
                .toList(),
            found.totalItems(),
            found.totalPages()
        );
    }

    /// Returns those of the Projects whose members the caller may view.
    List<ProjectSource> members(Map<UUID, SourceProject> projects, JwtAuthenticationToken authentication) {
        List<AccessScope> scopes = projects.keySet().stream().map(AccessScope::project).toList();
        return this.granted(scopes, principal(authentication), MEMBERS_PATH)
            .entrySet()
            .stream()
            .map(entry -> {
                SourceProject project = Objects.requireNonNull(projects.get(entry.getKey().id()));
                return new ProjectSource(
                    OwnershipContext.project(project.info().organizationId(), project.info().id()),
                    project.through().keySet(),
                    this.visible(entry.getValue())
                );
            })
            .toList();
    }

    private ObjectAuthorizationPredicate<UserInfo> visible(AuthorizationContext context) {
        ResolvedObjectAuthorization<UserInfo> visible = this.objects.resolve(context, PEOPLE_OPERATION);
        return visible.predicate();
    }

    private Map<UUID, OrganizationInfo> asked(UUID rootId, boolean includeDescendants) {
        List<OrganizationInfo> all = this.organizations.list();
        Map<UUID, OrganizationInfo> byId = all
            .stream()
            .collect(Collectors.toMap(OrganizationInfo::id, Function.identity()));
        Map<UUID, List<OrganizationInfo>> children = new HashMap<>();
        for (OrganizationInfo organization : all) {
            UUID parentId = organization.parentId();
            if (parentId != null) {
                children.computeIfAbsent(parentId, _ -> new ArrayList<>()).add(organization);
            }
        }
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

    private Map<UUID, SourceProject> through(List<ProjectInfo> found, Sources sources) {
        Map<UUID, ProjectOrganizations> taking = this.projects.organizations(
            found.stream().map(ProjectInfo::id).toList()
        );
        Map<UUID, SourceProject> listed = new LinkedHashMap<>();
        found.forEach(project -> {
            ProjectOrganizations organizations = taking.get(project.id());
            // An Organization can have left since the Project was read.
            if (organizations != null) {
                Map<UUID, ProjectRole> through = new HashMap<>(organizations.roles());
                through.keySet().retainAll(sources.projectSources);
                if (!through.isEmpty()) {
                    listed.put(project.id(), new SourceProject(project, through));
                }
            }
        });
        return listed;
    }

    private Map<AccessScope, AuthorizationContext> granted(
        Collection<AccessScope> scopes,
        AuthorizationPrincipal principal,
        String path
    ) {
        return this.accessible.granted(scopes, principal, new AuthorizationRequest("GET", path, Map.of()));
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
    static final class Sources {

        private final Map<UUID, OrganizationInfo> asked;
        private final Map<AccessScope, AuthorizationContext> people;
        private final Set<UUID> projectSources;

        private Sources(
            Map<UUID, OrganizationInfo> asked,
            Map<AccessScope, AuthorizationContext> people,
            Set<UUID> projectSources
        ) {
            this.asked = asked;
            this.people = people;
            this.projectSources = projectSources;
        }

        /// Returns the Organizations of which the caller may list people or Projects.
        Set<UUID> readable() {
            Set<UUID> readable = this.people
                .keySet()
                .stream()
                .map(AccessScope::id)
                .collect(Collectors.toCollection(LinkedHashSet::new));
            readable.addAll(this.projectSources);
            return readable;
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
