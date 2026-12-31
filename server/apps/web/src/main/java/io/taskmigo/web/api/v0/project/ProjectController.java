package io.taskmigo.web.api.v0.project;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.taskmigo.audit.application.query.AuditQueryService;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.model.AuditLog;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.organization.application.api.OrganizationException;
import io.taskmigo.organization.application.api.ProjectManagementService;
import io.taskmigo.organization.application.api.ProjectService;
import io.taskmigo.organization.model.ProjectInfo;
import io.taskmigo.organization.model.ProjectRole;
import io.taskmigo.web.api.v0.support.audit.HistoryEvent;
import io.taskmigo.web.api.v0.support.audit.RequestAuditContexts;
import io.taskmigo.web.api.v0.support.pagination.OffsetPageRequest;
import io.taskmigo.web.api.v0.support.response.ApiResponse;
import io.taskmigo.web.api.v0.support.response.ApiResponseFactory;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiCommonErrors;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiConflict;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiNotFound;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiUnsupportedMediaType;
import io.taskmigo.web.security.accessscope.SelectedAccessScope;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.net.URI;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.function.Supplier;
import org.jspecify.annotations.Nullable;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/// Manages the Projects of the selected Organization.
///
/// Statements of that Organization decide who may call each route. Managing a Project here gives no access to it. The
/// Organization takes part in every Project that it sees here, and changes only those that it owns.
@RestController
@RequestMapping(version = "0", produces = MediaType.APPLICATION_JSON_VALUE)
@OpenApiCommonErrors
@Tag(name = "Project")
class ProjectController {

    private final ProjectService projects;
    private final ProjectManagementService management;
    private final ProjectViews views;
    private final AuditQueryService audits;
    private final ApiResponseFactory responses;

    ProjectController(
        ProjectService projects,
        ProjectManagementService management,
        ProjectViews views,
        AuditQueryService audits,
        ApiResponseFactory responses
    ) {
        this.projects = projects;
        this.management = management;
        this.views = views;
        this.audits = audits;
        this.responses = responses;
    }

    @GetMapping("/projects")
    @Operation(
        summary = "List the Projects in which an Organization takes part, including archived ones",
        operationId = "listProjects"
    )
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<List<Response>, ApiResponse.BasicMeta>> list(
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        UUID organizationId = organizationId(accessScope);
        return this.responses.ok(
            this.views.responses(organizationId, this.projects.list(organizationId)),
            "resource.project.listed",
            "Projects listed"
        );
    }

    @PostMapping(value = "/projects", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(
        summary = "Create a Project with its first administrators",
        description = "Only the named administrators have access to it, not its creator.",
        operationId = "createProject"
    )
    @OpenApiConflict
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.CREATED)
    ResponseEntity<ApiResponse<Response, ApiResponse.BasicMeta>> create(
        @Valid @RequestBody CreateRequest input,
        JwtAuthenticationToken authentication,
        HttpServletRequest request,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        UUID organizationId = organizationId(accessScope);
        ProjectInfo created = AuditContexts.call(RequestAuditContexts.of(authentication, request), () ->
            this.management.create(organizationId, input.key(), input.name(), input.administratorIds())
        );
        return this.responses.created(
            URI.create("/api/v0/projects/" + created.id() + "?organizationId=" + organizationId),
            this.views.response(organizationId, created),
            "resource.project.created",
            "Project created"
        );
    }

    @GetMapping("/projects/{projectId}")
    @Operation(summary = "Get a Project", operationId = "readProject")
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Response, ApiResponse.BasicMeta>> read(
        @PathVariable UUID projectId,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        UUID organizationId = organizationId(accessScope);
        return this.responses.ok(
            this.views.response(organizationId, this.require(organizationId, projectId)),
            "resource.project.read",
            "Project read"
        );
    }

    @PatchMapping(value = "/projects/{projectId}", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Rename a Project", operationId = "renameProject")
    @OpenApiConflict
    @OpenApiNotFound
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Response, ApiResponse.BasicMeta>> rename(
        @PathVariable UUID projectId,
        @Valid @RequestBody RenameRequest input,
        JwtAuthenticationToken authentication,
        HttpServletRequest request,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        UUID organizationId = organizationId(accessScope);
        return this.changed(organizationId, authentication, request, () ->
            this.management.rename(organizationId, projectId, input.name())
        );
    }

    @PostMapping("/projects/{projectId}/archive")
    @Operation(
        summary = "Archive a Project",
        description = "It keeps its members, access rules and history, stays readable and accepts no change.",
        operationId = "archiveProject"
    )
    @OpenApiConflict
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Response, ApiResponse.BasicMeta>> archive(
        @PathVariable UUID projectId,
        JwtAuthenticationToken authentication,
        HttpServletRequest request,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        UUID organizationId = organizationId(accessScope);
        return this.changed(organizationId, authentication, request, () ->
            this.management.archive(organizationId, projectId)
        );
    }

    @PostMapping("/projects/{projectId}/restore")
    @Operation(summary = "Restore an archived Project", operationId = "restoreProject")
    @OpenApiConflict
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Response, ApiResponse.BasicMeta>> restore(
        @PathVariable UUID projectId,
        JwtAuthenticationToken authentication,
        HttpServletRequest request,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        UUID organizationId = organizationId(accessScope);
        return this.changed(organizationId, authentication, request, () ->
            this.management.restore(organizationId, projectId)
        );
    }

    @GetMapping("/projects/{projectId}/history")
    @Operation(summary = "List a Project's audit history", operationId = "listProjectHistory")
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<List<HistoryEvent>, ApiResponse.OffsetMeta>> history(
        @PathVariable UUID projectId,
        @ParameterObject @Valid OffsetPageRequest pagination,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        UUID organizationId = organizationId(accessScope);
        this.require(organizationId, projectId);
        this.views.requireOwner(organizationId, projectId);
        OffsetPage<AuditLog> page = this.audits.listForEntity(
            ProjectManagementService.AUDIT_ENTITY_TYPE,
            projectId.toString(),
            pagination.getPage(),
            pagination.getPageSize()
        );
        return this.responses.ok(
            page.items().stream().map(HistoryEvent::from).toList(),
            new ApiResponse.OffsetPagination(pagination, page),
            "resource.project.history.listed",
            "Project history listed"
        );
    }

    private ProjectInfo require(UUID organizationId, UUID projectId) {
        return this.projects.find(organizationId, projectId).orElseThrow(OrganizationException::unknownProject);
    }

    private ResponseEntity<ApiResponse<Response, ApiResponse.BasicMeta>> changed(
        UUID organizationId,
        JwtAuthenticationToken authentication,
        HttpServletRequest request,
        Supplier<ProjectInfo> change
    ) {
        ProjectInfo changed = AuditContexts.call(RequestAuditContexts.of(authentication, request), change);
        return this.responses.ok(
            this.views.response(organizationId, changed),
            "resource.project.updated",
            "Project updated"
        );
    }

    /// Projects are managed in their Organization, so selecting a Project reads like missing permission. Otherwise the
    /// administrator of one Project could manage every Project of the Organization.
    static UUID organizationId(AccessScope accessScope) {
        if (accessScope.type() != AccessScope.Type.ORGANIZATION) {
            throw new AccessDeniedException("Access denied");
        }
        return accessScope.id();
    }

    @Schema(name = "ProjectStatus")
    enum Status {
        ACTIVE,
        ARCHIVED,
    }

    @Schema(name = "ProjectInfo")
    record Response(
        UUID id,
        @Schema(description = "The Organization that was asked") UUID organizationId,
        String key,
        String name,
        Status status,
        Instant createdAt,
        @Nullable Instant archivedAt,
        @Schema(description = "How the asked Organization takes part") ProjectRole role,
        @Schema(description = "Every Organization that takes part, ordered by key")
        List<ProjectViews.Participant> organizations
    ) {}

    @Schema(name = "CreateProjectRequest")
    record CreateRequest(
        @Schema(description = "Lowercase letters, digits and single hyphens; it never changes", example = "website")
        @Nullable
        String key,
        @Nullable String name,
        @Schema(description = "The active Users who administer it from the start")
        @NotEmpty
        List<@NotNull UUID> administratorIds
    ) {}

    @Schema(name = "RenameProjectRequest")
    record RenameRequest(@Nullable String name) {}
}
