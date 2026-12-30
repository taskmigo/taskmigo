package io.taskmigo.web.api.v0.project;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.application.api.AccessibleScopes;
import io.taskmigo.organization.application.api.OrganizationService;
import io.taskmigo.organization.application.api.ProjectService;
import io.taskmigo.organization.model.OrganizationInfo;
import io.taskmigo.organization.model.ProjectInfo;
import io.taskmigo.web.api.support.ProjectPages;
import io.taskmigo.web.api.v0.support.response.ApiResponse;
import io.taskmigo.web.api.v0.support.response.ApiResponseFactory;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiCommonErrors;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/// Tells signed-in Users in which Projects they have access, so that they can switch to them.
///
/// Everybody may ask, because the answer only holds what the same User could find out by trying. The Organization of a
/// Project is named by its key and name only, so that the address of the Project can be shown to a User who cannot open
/// the Organization.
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
    ResponseEntity<ApiResponse<List<Response>, ApiResponse.BasicMeta>> list(JwtAuthenticationToken authentication) {
        String username = authentication.getToken().getClaimAsString("principal_username");
        AuthorizationPrincipal principal = new AuthorizationPrincipal(
            UUID.fromString(Objects.requireNonNull(authentication.getToken().getClaimAsString("user_id"))),
            username == null ? authentication.getName() : username
        );
        // The workspace asks on every visit, so only Projects that the User's Statements can reach are loaded.
        Set<UUID> candidates = this.accessible.candidates(AccessScope.Type.PROJECT, principal, ProjectPages.ANY);
        List<ProjectInfo> all = candidates == null ? this.projects.listAll() : this.projects.listAmong(candidates);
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
        Map<UUID, OrganizationInfo> parents = this.organizations
            .list()
            .stream()
            .collect(Collectors.toMap(OrganizationInfo::id, Function.identity()));
        return this.responses.ok(
            all
                .stream()
                .filter(project -> available.contains(project.id()))
                .map(project -> Response.from(project, Objects.requireNonNull(parents.get(project.organizationId()))))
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

    @Schema(name = "AvailableProject")
    record Response(
        UUID id,
        String key,
        String name,
        @Schema(description = "ARCHIVED when the Project or its Organization is archived")
        ProjectController.Status status,
        Parent organization
    ) {
        static Response from(ProjectInfo project, OrganizationInfo organization) {
            return new Response(
                project.id(),
                project.key(),
                project.name(),
                project.active() && organization.active()
                    ? ProjectController.Status.ACTIVE
                    : ProjectController.Status.ARCHIVED,
                new Parent(organization.id(), organization.key(), organization.name())
            );
        }
    }

    @Schema(name = "AvailableProjectOrganization")
    record Parent(UUID id, String key, String name) {}
}
