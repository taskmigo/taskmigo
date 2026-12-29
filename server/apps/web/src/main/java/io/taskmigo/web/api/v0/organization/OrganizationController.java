package io.taskmigo.web.api.v0.organization;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.taskmigo.audit.application.query.AuditQueryService;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.model.AuditLog;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.organization.application.api.OrganizationException;
import io.taskmigo.organization.application.api.OrganizationManagementService;
import io.taskmigo.organization.application.api.OrganizationService;
import io.taskmigo.organization.model.OrganizationInfo;
import io.taskmigo.web.api.v0.support.audit.HistoryEvent;
import io.taskmigo.web.api.v0.support.audit.RequestAuditContexts;
import io.taskmigo.web.api.v0.support.pagination.OffsetPageRequest;
import io.taskmigo.web.api.v0.support.response.ApiResponse;
import io.taskmigo.web.api.v0.support.response.ApiResponseFactory;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiCommonErrors;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiConflict;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiNotFound;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiUnsupportedMediaType;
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
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/// Manages the Organizations of the Instance.
///
/// Statements of the Instance decide who may call each route. Managing an Organization here gives no access to its work.
@RestController
@RequestMapping(version = "0", produces = MediaType.APPLICATION_JSON_VALUE)
@OpenApiCommonErrors
@Tag(name = "Organization")
class OrganizationController {

    private final OrganizationService organizations;
    private final OrganizationManagementService management;
    private final AuditQueryService audits;
    private final ApiResponseFactory responses;

    OrganizationController(
        OrganizationService organizations,
        OrganizationManagementService management,
        AuditQueryService audits,
        ApiResponseFactory responses
    ) {
        this.organizations = organizations;
        this.management = management;
        this.audits = audits;
        this.responses = responses;
    }

    @GetMapping("/organizations")
    @Operation(summary = "List all Organizations, including archived ones", operationId = "listOrganizations")
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<List<Response>, ApiResponse.BasicMeta>> list() {
        return this.responses.ok(
            this.organizations.list().stream().map(Response::from).toList(),
            "resource.organization.listed",
            "Organizations listed"
        );
    }

    @PostMapping(value = "/organizations", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(
        summary = "Create an Organization with its first administrators",
        description = "Only the named administrators have access to its work and access rules, not its creator.",
        operationId = "createOrganization"
    )
    @OpenApiConflict
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.CREATED)
    ResponseEntity<ApiResponse<Response, ApiResponse.BasicMeta>> create(
        @Valid @RequestBody CreateRequest input,
        JwtAuthenticationToken authentication,
        HttpServletRequest request
    ) {
        OrganizationInfo created = AuditContexts.call(RequestAuditContexts.of(authentication, request), () ->
            this.management.create(input.key(), input.name(), input.parentId(), input.administratorIds())
        );
        return this.responses.created(
            URI.create("/api/v0/organizations/" + created.id()),
            Response.from(created),
            "resource.organization.created",
            "Organization created"
        );
    }

    @GetMapping("/organizations/{organizationId}")
    @Operation(summary = "Get an Organization", operationId = "readOrganization")
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Response, ApiResponse.BasicMeta>> read(@PathVariable UUID organizationId) {
        return this.responses.ok(
            Response.from(this.require(organizationId)),
            "resource.organization.read",
            "Organization read"
        );
    }

    @PatchMapping(value = "/organizations/{organizationId}", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Rename an Organization", operationId = "renameOrganization")
    @OpenApiConflict
    @OpenApiNotFound
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Response, ApiResponse.BasicMeta>> rename(
        @PathVariable UUID organizationId,
        @Valid @RequestBody RenameRequest input,
        JwtAuthenticationToken authentication,
        HttpServletRequest request
    ) {
        return this.changed(authentication, request, () -> this.management.rename(organizationId, input.name()));
    }

    @PutMapping(value = "/organizations/{organizationId}/parent", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(
        summary = "Move an Organization with everything below it",
        description = "Without a parent, the Organization becomes a root.",
        operationId = "moveOrganization"
    )
    @OpenApiConflict
    @OpenApiNotFound
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Response, ApiResponse.BasicMeta>> move(
        @PathVariable UUID organizationId,
        @Valid @RequestBody MoveRequest input,
        JwtAuthenticationToken authentication,
        HttpServletRequest request
    ) {
        return this.changed(authentication, request, () -> this.management.move(organizationId, input.parentId()));
    }

    @PostMapping("/organizations/{organizationId}/archive")
    @Operation(
        summary = "Archive an Organization",
        description = "The Organization must have no active child. It and its work stay readable and accept no change.",
        operationId = "archiveOrganization"
    )
    @OpenApiConflict
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Response, ApiResponse.BasicMeta>> archive(
        @PathVariable UUID organizationId,
        JwtAuthenticationToken authentication,
        HttpServletRequest request
    ) {
        return this.changed(authentication, request, () -> this.management.archive(organizationId));
    }

    @PostMapping("/organizations/{organizationId}/restore")
    @Operation(summary = "Restore an archived Organization", operationId = "restoreOrganization")
    @OpenApiConflict
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Response, ApiResponse.BasicMeta>> restore(
        @PathVariable UUID organizationId,
        JwtAuthenticationToken authentication,
        HttpServletRequest request
    ) {
        return this.changed(authentication, request, () -> this.management.restore(organizationId));
    }

    @GetMapping("/organizations/{organizationId}/history")
    @Operation(summary = "List an Organization's audit history", operationId = "listOrganizationHistory")
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<List<HistoryEvent>, ApiResponse.OffsetMeta>> history(
        @PathVariable UUID organizationId,
        @ParameterObject @Valid OffsetPageRequest pagination
    ) {
        this.require(organizationId);
        OffsetPage<AuditLog> page = this.audits.listForEntity(
            OrganizationManagementService.AUDIT_ENTITY_TYPE,
            organizationId.toString(),
            pagination.getPage(),
            pagination.getPageSize()
        );
        return this.responses.ok(
            page.items().stream().map(HistoryEvent::from).toList(),
            new ApiResponse.OffsetPagination(pagination, page),
            "resource.organization.history.listed",
            "Organization history listed"
        );
    }

    private OrganizationInfo require(UUID id) {
        return this.organizations.find(id).orElseThrow(OrganizationException::unknown);
    }

    private ResponseEntity<ApiResponse<Response, ApiResponse.BasicMeta>> changed(
        JwtAuthenticationToken authentication,
        HttpServletRequest request,
        Supplier<OrganizationInfo> change
    ) {
        OrganizationInfo changed = AuditContexts.call(RequestAuditContexts.of(authentication, request), change);
        return this.responses.ok(Response.from(changed), "resource.organization.updated", "Organization updated");
    }

    @Schema(name = "OrganizationStatus")
    enum Status {
        ACTIVE,
        ARCHIVED,
    }

    @Schema(name = "OrganizationInfo")
    record Response(
        UUID id,
        String key,
        String name,
        @Schema(description = "The Organization directly above, or null for a root") @Nullable UUID parentId,
        Status status,
        Instant createdAt,
        @Nullable Instant archivedAt
    ) {
        static Response from(OrganizationInfo organization) {
            return new Response(
                organization.id(),
                organization.key(),
                organization.name(),
                organization.parentId(),
                organization.active() ? Status.ACTIVE : Status.ARCHIVED,
                organization.createdAt(),
                organization.archivedAt()
            );
        }
    }

    @Schema(name = "CreateOrganizationRequest")
    record CreateRequest(
        @Schema(
            description = "Lowercase letters, digits and single hyphens; it never changes",
            example = "acme-vietnam"
        )
        @Nullable
        String key,
        @Nullable String name,
        @Schema(description = "The Organization directly above; omit it for a root") @Nullable UUID parentId,
        @Schema(description = "The active Users who administer it from the start")
        @NotEmpty
        List<@NotNull UUID> administratorIds
    ) {}

    @Schema(name = "RenameOrganizationRequest")
    record RenameRequest(@Nullable String name) {}

    @Schema(name = "MoveOrganizationRequest")
    record MoveRequest(
        @Schema(description = "The new parent, or null to make the Organization a root") @Nullable UUID parentId
    ) {}
}
