package io.taskmigo.web.api.v0.project;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.AuthorizationRequest;
import io.taskmigo.authorization.request.application.api.AccessibleScopes;
import io.taskmigo.organization.application.api.OrganizationException;
import io.taskmigo.organization.application.api.ProjectParticipationService;
import io.taskmigo.organization.application.api.ProjectService;
import io.taskmigo.organization.model.OrganizationInfo;
import io.taskmigo.organization.model.ProjectInfo;
import io.taskmigo.organization.model.ProjectInvitation;
import io.taskmigo.organization.model.ProjectRole;
import io.taskmigo.web.api.v0.support.audit.RequestAuditContexts;
import io.taskmigo.web.api.v0.support.response.ApiResponse;
import io.taskmigo.web.api.v0.support.response.ApiResponseFactory;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiCommonErrors;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiConflict;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiNotFound;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiUnsupportedMediaType;
import io.taskmigo.web.security.accessscope.SelectedAccessScope;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/// Invites Organizations to Projects and ends their participation, always as the selected Organization.
///
/// Statements of that Organization decide who may call each route. Nothing here gives access to a Project.
@RestController
@RequestMapping(version = "0", produces = MediaType.APPLICATION_JSON_VALUE)
@OpenApiCommonErrors
@Tag(name = "Project")
class ProjectParticipationController {

    /// The request that answers an invitation. Who may make it in an Organization can also add it to a Project.
    private static final AuthorizationRequest ACCEPT = new AuthorizationRequest(
        "POST",
        "/api/v0/project-invitations/00000000-0000-0000-0000-000000000000/accept",
        Map.of()
    );

    private final ProjectService projects;
    private final ProjectParticipationService participation;
    private final ProjectViews views;
    private final AccessibleScopes accessible;
    private final ApiResponseFactory responses;

    ProjectParticipationController(
        ProjectService projects,
        ProjectParticipationService participation,
        ProjectViews views,
        AccessibleScopes accessible,
        ApiResponseFactory responses
    ) {
        this.projects = projects;
        this.participation = participation;
        this.views = views;
        this.accessible = accessible;
        this.responses = responses;
    }

    @GetMapping("/projects/{projectId}/organizations")
    @Operation(
        summary = "List the Organizations of a Project and, for an owner, the open invitations",
        operationId = "listProjectOrganizations"
    )
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Response, ApiResponse.BasicMeta>> list(
        @PathVariable UUID projectId,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        UUID organizationId = ProjectController.organizationId(accessScope);
        this.require(organizationId, projectId);
        return this.responses.ok(
            this.describe(organizationId, projectId),
            "resource.project.organization.listed",
            "Organizations of the Project listed"
        );
    }

    @PostMapping(value = "/projects/{projectId}/invitations", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(
        summary = "Invite an Organization to a Project",
        description = "The Organization takes part at once when the User may also answer for it.",
        operationId = "inviteProjectOrganization"
    )
    @OpenApiConflict
    @OpenApiNotFound
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Response, ApiResponse.BasicMeta>> invite(
        @PathVariable UUID projectId,
        @Valid @RequestBody InviteRequest input,
        JwtAuthenticationToken authentication,
        HttpServletRequest request,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        UUID organizationId = ProjectController.organizationId(accessScope);
        AuthorizationPrincipal principal = principal(authentication);
        // Decided before the change starts, because the decision takes a database connection of its own.
        UUID answersFor = this.participation
            .organizationWithKey(input.organizationKey())
            .filter(
                invited ->
                    !this.accessible
                        .among(List.of(AccessScope.organization(invited)), principal, List.of(ACCEPT))
                        .isEmpty()
            )
            .orElse(null);
        AuditContexts.run(RequestAuditContexts.of(authentication, request), () ->
            this.participation.invite(organizationId, projectId, input.organizationKey(), input.role(), answersFor)
        );
        return this.changed(organizationId, projectId);
    }

    @DeleteMapping("/projects/{projectId}/invitations/{invitationId}")
    @Operation(summary = "Withdraw an open invitation", operationId = "withdrawProjectInvitation")
    @OpenApiConflict
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Response, ApiResponse.BasicMeta>> withdraw(
        @PathVariable UUID projectId,
        @PathVariable UUID invitationId,
        JwtAuthenticationToken authentication,
        HttpServletRequest request,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        UUID organizationId = ProjectController.organizationId(accessScope);
        AuditContexts.run(RequestAuditContexts.of(authentication, request), () ->
            this.participation.withdraw(organizationId, projectId, invitationId)
        );
        return this.changed(organizationId, projectId);
    }

    @PostMapping("/projects/{projectId}/contributor")
    @Operation(summary = "Make the selected owner a contributor", operationId = "becomeProjectContributor")
    @OpenApiConflict
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Response, ApiResponse.BasicMeta>> becomeContributor(
        @PathVariable UUID projectId,
        JwtAuthenticationToken authentication,
        HttpServletRequest request,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        UUID organizationId = ProjectController.organizationId(accessScope);
        AuditContexts.run(RequestAuditContexts.of(authentication, request), () ->
            this.participation.becomeContributor(organizationId, projectId)
        );
        return this.changed(organizationId, projectId);
    }

    @DeleteMapping("/projects/{projectId}/organizations/{endedOrganizationId}")
    @Operation(
        summary = "End the participation of the selected Organization, or of a contributor",
        description = "Members and their access in the Project stay.",
        operationId = "endProjectParticipation"
    )
    @OpenApiConflict
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Void, ApiResponse.BasicMeta>> end(
        @PathVariable UUID projectId,
        @PathVariable UUID endedOrganizationId,
        JwtAuthenticationToken authentication,
        HttpServletRequest request,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        UUID organizationId = ProjectController.organizationId(accessScope);
        AuditContexts.run(RequestAuditContexts.of(authentication, request), () ->
            this.participation.end(organizationId, projectId, endedOrganizationId)
        );
        return this.responses.ok("resource.project.organization.updated", "Organizations of the Project updated");
    }

    @GetMapping("/project-invitations")
    @Operation(summary = "List the open invitations of an Organization", operationId = "listProjectInvitations")
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<List<ReceivedInvitation>, ApiResponse.BasicMeta>> received(
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        UUID organizationId = ProjectController.organizationId(accessScope);
        List<ProjectInvitation> open = this.participation.invitationsOfOrganization(organizationId);
        Map<UUID, ProjectInfo> invitedTo = this.projects
            .listAmong(open.stream().map(ProjectInvitation::projectId).toList())
            .stream()
            .collect(Collectors.toMap(ProjectInfo::id, Function.identity()));
        Map<UUID, List<ProjectViews.Participant>> participants = this.views.participants(invitedTo.keySet());
        return this.responses.ok(
            open
                .stream()
                .map(invitation -> {
                    ProjectInfo project = Objects.requireNonNull(invitedTo.get(invitation.projectId()));
                    return new ReceivedInvitation(
                        invitation.id(),
                        invitation.role(),
                        new InvitedProject(project.id(), project.key(), project.name()),
                        Objects.requireNonNull(participants.get(project.id()))
                            .stream()
                            .filter(participant -> participant.role() == ProjectRole.OWNER)
                            .toList(),
                        invitation.createdAt()
                    );
                })
                .toList(),
            "resource.project.invitation.listed",
            "Invitations listed"
        );
    }

    @PostMapping("/project-invitations/{invitationId}/accept")
    @Operation(summary = "Accept an invitation to a Project", operationId = "acceptProjectInvitation")
    @OpenApiConflict
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Void, ApiResponse.BasicMeta>> accept(
        @PathVariable UUID invitationId,
        JwtAuthenticationToken authentication,
        HttpServletRequest request,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        UUID organizationId = ProjectController.organizationId(accessScope);
        AuditContexts.run(RequestAuditContexts.of(authentication, request), () ->
            this.participation.accept(organizationId, invitationId)
        );
        return this.responses.ok("resource.project.invitation.accepted", "Invitation accepted");
    }

    @PostMapping("/project-invitations/{invitationId}/decline")
    @Operation(summary = "Decline an invitation to a Project", operationId = "declineProjectInvitation")
    @OpenApiConflict
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Void, ApiResponse.BasicMeta>> decline(
        @PathVariable UUID invitationId,
        JwtAuthenticationToken authentication,
        HttpServletRequest request,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        UUID organizationId = ProjectController.organizationId(accessScope);
        AuditContexts.run(RequestAuditContexts.of(authentication, request), () ->
            this.participation.decline(organizationId, invitationId)
        );
        return this.responses.ok("resource.project.invitation.declined", "Invitation declined");
    }

    private ResponseEntity<ApiResponse<Response, ApiResponse.BasicMeta>> changed(UUID organizationId, UUID projectId) {
        return this.responses.ok(
            this.describe(organizationId, projectId),
            "resource.project.organization.updated",
            "Organizations of the Project updated"
        );
    }

    private Response describe(UUID organizationId, UUID projectId) {
        List<ProjectInvitation> open = this.participation.invitationsOfProject(organizationId, projectId);
        Map<UUID, OrganizationInfo> invited = this.views.organizationsById(
            open.stream().map(ProjectInvitation::organizationId).toList()
        );
        return new Response(
            this.views.participants(List.of(projectId)).getOrDefault(projectId, List.of()),
            open
                .stream()
                .map(invitation ->
                    SentInvitation.from(invitation, Objects.requireNonNull(invited.get(invitation.organizationId())))
                )
                .toList()
        );
    }

    private void require(UUID organizationId, UUID projectId) {
        this.projects.find(organizationId, projectId).orElseThrow(OrganizationException::unknownProject);
    }

    private static AuthorizationPrincipal principal(JwtAuthenticationToken authentication) {
        String username = authentication.getToken().getClaimAsString("principal_username");
        return new AuthorizationPrincipal(
            UUID.fromString(Objects.requireNonNull(authentication.getToken().getClaimAsString("user_id"))),
            username == null ? authentication.getName() : username
        );
    }

    @Schema(name = "ProjectOrganizations")
    record Response(List<ProjectViews.Participant> organizations, List<SentInvitation> invitations) {}

    @Schema(name = "ProjectInvitationSent")
    record SentInvitation(
        UUID id,
        UUID organizationId,
        String organizationKey,
        String organizationName,
        ProjectRole role,
        Instant createdAt
    ) {
        static SentInvitation from(ProjectInvitation invitation, OrganizationInfo organization) {
            return new SentInvitation(
                invitation.id(),
                organization.id(),
                organization.key(),
                organization.name(),
                invitation.role(),
                invitation.createdAt()
            );
        }
    }

    @Schema(name = "ProjectInvitationReceived")
    record ReceivedInvitation(
        UUID id,
        ProjectRole role,
        InvitedProject project,
        List<ProjectViews.Participant> owners,
        Instant createdAt
    ) {}

    @Schema(name = "InvitedProject")
    record InvitedProject(UUID id, String key, String name) {}

    @Schema(name = "InviteProjectOrganizationRequest")
    record InviteRequest(
        @Schema(description = "The exact key of the Organization", example = "acme") @Nullable String organizationKey,
        @NotNull ProjectRole role
    ) {}
}
