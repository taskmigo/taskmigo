package io.taskmigo.web.api.v0.project;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.application.api.AccessibleScopes;
import io.taskmigo.organization.application.api.OrganizationService;
import io.taskmigo.organization.application.api.ProjectService;
import io.taskmigo.organization.model.OrganizationInfo;
import io.taskmigo.organization.model.ProjectInfo;
import io.taskmigo.organization.model.ProjectOrganizations;
import io.taskmigo.web.api.support.OrganizationPages;
import io.taskmigo.web.api.support.ProjectPages;
import io.taskmigo.web.api.v0.support.response.ApiResponse;
import io.taskmigo.web.api.v0.support.response.ApiResponseFactory;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiCommonErrors;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/// Tells signed-in Users in which Projects they have access, so that they can switch to them.
///
/// Everybody may ask, because the answer only holds what the same User could find out by trying. An Organization of a
/// Project is named by its key and name only, so that the address of the Project can be shown to a User who cannot open
/// the Organization. A Project has one entry for each of its Organizations that the User can open, and one if the User
/// can open none. Its address works under each of its Organizations, so one address can also be asked for.
@RestController
@RequestMapping(version = "0", produces = MediaType.APPLICATION_JSON_VALUE)
@OpenApiCommonErrors
@Tag(name = "Project")
class AvailableProjectController {

    private final OrganizationService organizations;
    private final ProjectService projects;
    private final AccessibleScopes accessible;
    private final ApiResponseFactory responses;

    AvailableProjectController(
        OrganizationService organizations,
        ProjectService projects,
        AccessibleScopes accessible,
        ApiResponseFactory responses
    ) {
        this.organizations = organizations;
        this.projects = projects;
        this.accessible = accessible;
        this.responses = responses;
    }

    @GetMapping("/me/projects")
    @Operation(
        summary = "List the Projects that the signed-in user can open, including archived ones",
        operationId = "listAvailableProjects"
    )
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<List<Response>, ApiResponse.BasicMeta>> list(
        JwtAuthenticationToken authentication,
        @Parameter(
            description = "Answer only what opens below this Organization, also if the User cannot open it"
        ) @RequestParam(required = false) @Nullable String organizationKey,
        @Parameter(description = "Answer only the Projects with this key") @RequestParam(
            required = false
        ) @Nullable String projectKey
    ) {
        String username = authentication.getToken().getClaimAsString("principal_username");
        AuthorizationPrincipal principal = new AuthorizationPrincipal(
            UUID.fromString(Objects.requireNonNull(authentication.getToken().getClaimAsString("user_id"))),
            username == null ? authentication.getName() : username
        );
        // The workspace asks on every visit, so only Projects that the User's Statements can reach are loaded.
        Set<UUID> candidates = this.accessible.candidates(AccessScope.Type.PROJECT, principal, ProjectPages.ANY);
        // One address asks about one key, so no access is decided for the other Projects.
        List<ProjectInfo> all = (candidates == null ? this.projects.listAll() : this.projects.listAmong(candidates))
            .stream()
            .filter(project -> projectKey == null || project.key().equalsIgnoreCase(projectKey))
            .toList();
        Set<UUID> available = this.accessible
            .among(
                all
                    .stream()
                    .map(project -> AccessScope.project(project.id()))
                    .toList(),
                principal,
                ProjectPages.ANY
            )
            .stream()
            .map(AccessScope::id)
            .collect(Collectors.toSet());
        List<ProjectInfo> open = all
            .stream()
            .filter(project -> available.contains(project.id()))
            .toList();
        Map<UUID, ProjectOrganizations> taking = this.projects.organizations(
            open.stream().map(ProjectInfo::id).toList()
        );
        Map<UUID, OrganizationInfo> organizationsById = this.organizations
            .listAmong(
                taking
                    .values()
                    .stream()
                    .flatMap(organizationsOfProject -> organizationsOfProject.roles().keySet().stream())
                    .distinct()
                    .toList()
            )
            .stream()
            .collect(Collectors.toMap(OrganizationInfo::id, Function.identity()));
        // A shared Project is listed below every Organization that the User can open. One address does not ask which.
        Set<UUID> openable = organizationKey == null ? this.openable(taking.values(), principal) : Set.of();
        return this.responses.ok(
            open
                .stream()
                .flatMap(project -> {
                    ProjectOrganizations of = Objects.requireNonNull(taking.get(project.id()));
                    return organizationKey == null
                        ? entries(project, of, organizationsById, openable)
                        : entryBelow(organizationKey, project, of, organizationsById);
                })
                .sorted(
                    Comparator.comparing((Response project) -> project.organization().key()).thenComparing(
                        Response::key
                    )
                )
                .toList(),
            "resource.project.available.listed",
            "Available Projects listed"
        );
    }

    /// Returns the entry of a Project below one of its Organizations, or none when that one takes no part.
    private static Stream<Response> entryBelow(
        String organizationKey,
        ProjectInfo project,
        ProjectOrganizations taking,
        Map<UUID, OrganizationInfo> organizationsById
    ) {
        boolean writable = writable(project, taking, organizationsById);
        return taking
            .roles()
            .keySet()
            .stream()
            .map(id -> Objects.requireNonNull(organizationsById.get(id)))
            .filter(organization -> organization.key().equalsIgnoreCase(organizationKey))
            .map(organization -> Response.from(project, organization, writable));
    }

    private Set<UUID> openable(Collection<ProjectOrganizations> taking, AuthorizationPrincipal principal) {
        return this.accessible
            .among(
                taking
                    .stream()
                    .flatMap(organizationsOfProject -> organizationsOfProject.roles().keySet().stream())
                    .distinct()
                    .map(AccessScope::organization)
                    .toList(),
                principal,
                OrganizationPages.ANY
            )
            .stream()
            .map(AccessScope::id)
            .collect(Collectors.toSet());
    }

    private static boolean writable(
        ProjectInfo project,
        ProjectOrganizations taking,
        Map<UUID, OrganizationInfo> organizationsById
    ) {
        return taking.acceptsChanges(project.active(), owner ->
            Objects.requireNonNull(organizationsById.get(owner)).active()
        );
    }

    private static Stream<Response> entries(
        ProjectInfo project,
        ProjectOrganizations taking,
        Map<UUID, OrganizationInfo> organizationsById,
        Set<UUID> openable
    ) {
        List<OrganizationInfo> owners = taking
            .owners()
            .stream()
            .map(owner -> Objects.requireNonNull(organizationsById.get(owner)))
            .sorted(Comparator.comparing(OrganizationInfo::key))
            .toList();
        boolean writable = writable(project, taking, organizationsById);
        List<OrganizationInfo> parents = taking
            .roles()
            .keySet()
            .stream()
            .filter(openable::contains)
            .map(id -> Objects.requireNonNull(organizationsById.get(id)))
            .toList();
        // Somebody who can open none of them finds the Project once, below one owner.
        if (parents.isEmpty()) {
            parents = List.of(owners.stream().filter(OrganizationInfo::active).findFirst().orElse(owners.getFirst()));
        }
        return parents.stream().map(organization -> Response.from(project, organization, writable));
    }

    @Schema(name = "AvailableProject")
    record Response(
        UUID id,
        String key,
        String name,
        @Schema(description = "ARCHIVED when the Project or every Organization that owns it is archived")
        ProjectController.Status status,
        Parent organization
    ) {
        static Response from(ProjectInfo project, OrganizationInfo organization, boolean writable) {
            return new Response(
                project.id(),
                project.key(),
                project.name(),
                writable ? ProjectController.Status.ACTIVE : ProjectController.Status.ARCHIVED,
                new Parent(organization.id(), organization.key(), organization.name())
            );
        }
    }

    @Schema(name = "AvailableProjectOrganization")
    record Parent(UUID id, String key, String name) {}
}
