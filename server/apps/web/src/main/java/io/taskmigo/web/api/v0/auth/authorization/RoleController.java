package io.taskmigo.web.api.v0.auth.authorization;

import com.fasterxml.jackson.annotation.JsonInclude;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.request.AuthorizationContext;
import io.taskmigo.authorization.role.RoleInfo;
import io.taskmigo.authorization.role.application.api.RoleAuthorizationService;
import io.taskmigo.authorization.role.application.api.RoleManagementService;
import io.taskmigo.authorization.role.application.api.RoleService;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.query.ListQuerySpec;
import io.taskmigo.query.QueryOperation;
import io.taskmigo.web.api.support.objectauthorization.ObjectAuthorizationResolver;
import io.taskmigo.web.api.support.objectauthorization.ResolvedObjectAuthorization;
import io.taskmigo.web.api.support.query.ListQueryOptions;
import io.taskmigo.web.api.support.query.ListQueryResolver;
import io.taskmigo.web.api.v0.support.access.AccessAssembler;
import io.taskmigo.web.api.v0.support.access.AccessSet;
import io.taskmigo.web.api.v0.support.access.StatementSet;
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
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.net.URI;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(version = "0", produces = MediaType.APPLICATION_JSON_VALUE)
@OpenApiCommonErrors
@Tag(name = "Role")
class RoleController {

    private static final int MAX_NAME_LENGTH = 200;
    private static final int MAX_DESCRIPTION_LENGTH = 1000;

    private final RoleService roles;
    private final RoleManagementService management;
    private final AccessAssembler access;
    private final RoleAuthorizationService roleAuthorization;
    private final ListQueryResolver queryResolver;
    private final ObjectAuthorizationResolver objectAuthorization;
    private final ApiResponseFactory responses;

    RoleController(
        RoleService roles,
        RoleManagementService management,
        AccessAssembler access,
        RoleAuthorizationService roleAuthorization,
        ListQueryResolver queryResolver,
        ObjectAuthorizationResolver objectAuthorization,
        ApiResponseFactory responses
    ) {
        this.roles = roles;
        this.management = management;
        this.access = access;
        this.roleAuthorization = roleAuthorization;
        this.queryResolver = queryResolver;
        this.objectAuthorization = objectAuthorization;
        this.responses = responses;
    }

    @PatchMapping(value = "/roles/{roleId}/statements", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Replace a role's direct statements")
    @OpenApiConflict
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Void, ApiResponse.BasicMeta>> setStatements(
        @PathVariable UUID roleId,
        @Valid @RequestBody StatementAssignmentRequest request,
        JwtAuthenticationToken authentication,
        HttpServletRequest httpRequest,
        @SelectedAccessScope AccessScope accessScope,
        AuthorizationContext context
    ) {
        AuditContexts.run(RequestAuditContexts.of(authentication, httpRequest), () ->
            this.roleAuthorization.setStatements(
                accessScope,
                roleId,
                request.statementIds() == null ? Set.of() : request.statementIds(),
                context.delegation()
            )
        );
        return this.responses.ok("resource.role.statements.updated", "Role statements updated");
    }

    @GetMapping("/roles")
    @QueryOperation("access-control.roles.list")
    @Operation(summary = "List roles")
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<List<Response>, ApiResponse.OffsetMeta>> list(
        @ParameterObject @Valid OffsetPageRequest pagination,
        @ParameterObject @Valid ListQueryOptions query,
        @SelectedAccessScope AccessScope accessScope
    ) {
        ListQuerySpec<RoleInfo> filter = this.queryResolver.resolve(query);
        ResolvedObjectAuthorization<RoleInfo> authorization = this.objectAuthorization.resolve();
        OffsetPage<RoleInfo> roles = this.roles.listRoles(
            accessScope,
            pagination.getPage(),
            pagination.getPageSize(),
            filter,
            authorization.predicate()
        );
        return this.responses.ok(
            roles.items().stream().map(Response::from).toList(),
            new ApiResponse.OffsetPagination(pagination, roles),
            "resource.role.listed",
            "Roles listed"
        );
    }

    @GetMapping("/roles/{roleId}")
    @QueryOperation("access-control.roles.read")
    @Operation(summary = "Get a role", operationId = "readRole")
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Detail, ApiResponse.BasicMeta>> read(
        @PathVariable UUID roleId,
        @SelectedAccessScope AccessScope accessScope
    ) {
        ResolvedObjectAuthorization<RoleInfo> authorization = this.objectAuthorization.resolve();
        RoleInfo role = this.roles.readRole(accessScope, roleId, authorization.predicate());
        AccessAssembler.Result access = this.access.assemble(
            Set.of(),
            role.children().stream().map(RoleInfo::id).toList()
        );
        return this.responses.ok(
            Detail.from(role, access.roles(), this.access.statements(role)),
            "resource.role.read",
            "Role read"
        );
    }

    @PatchMapping(value = "/roles/{roleId}", consumes = MediaType.APPLICATION_JSON_VALUE)
    @QueryOperation("access-control.roles.update")
    @Operation(summary = "Update a role", operationId = "updateRole")
    @OpenApiNotFound
    @OpenApiConflict
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Void, ApiResponse.BasicMeta>> update(
        @PathVariable UUID roleId,
        @Valid @RequestBody UpdateRequest request,
        JwtAuthenticationToken authentication,
        HttpServletRequest httpRequest,
        @SelectedAccessScope AccessScope accessScope,
        AuthorizationContext context
    ) {
        ResolvedObjectAuthorization<RoleInfo> authorization = this.objectAuthorization.resolve();
        AuditContexts.run(RequestAuditContexts.of(authentication, httpRequest), () ->
            this.management.update(
                accessScope,
                roleId,
                authorization.predicate(),
                request.displayName(),
                request.description(),
                request.roleIds(),
                request.statementIds(),
                context.delegation()
            )
        );
        return this.responses.ok("resource.role.updated", "Role updated");
    }

    @DeleteMapping("/roles/{roleId}")
    @QueryOperation("access-control.roles.delete")
    @Operation(summary = "Delete a role", operationId = "deleteRole")
    @OpenApiNotFound
    @OpenApiConflict
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Void, ApiResponse.BasicMeta>> delete(
        @PathVariable UUID roleId,
        JwtAuthenticationToken authentication,
        HttpServletRequest httpRequest,
        @SelectedAccessScope AccessScope accessScope,
        AuthorizationContext context
    ) {
        ResolvedObjectAuthorization<RoleInfo> authorization = this.objectAuthorization.resolve();
        AuditContexts.run(RequestAuditContexts.of(authentication, httpRequest), () ->
            this.management.delete(accessScope, roleId, authorization.predicate(), context.delegation())
        );
        return this.responses.ok("resource.role.deleted", "Role deleted");
    }

    @PostMapping(value = "/roles", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Create a role")
    @OpenApiConflict
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.CREATED)
    ResponseEntity<ApiResponse<Map<String, UUID>, ApiResponse.BasicMeta>> createRole(
        @Valid @RequestBody Request request,
        JwtAuthenticationToken authentication,
        HttpServletRequest httpRequest,
        @SelectedAccessScope AccessScope accessScope,
        AuthorizationContext context
    ) {
        UUID id = AuditContexts.call(RequestAuditContexts.of(authentication, httpRequest), () ->
            this.management.create(
                accessScope,
                request.code(),
                request.displayName(),
                request.description(),
                request.roleIds(),
                request.statementIds(),
                context.delegation()
            )
        );
        return this.responses.created(
            URI.create("/api/v0/roles/" + id),
            Map.of("id", id),
            "resource.role.created",
            "Role created"
        );
    }

    @Schema(name = "RoleInfo")
    record Response(
        UUID id,
        String code,
        String displayName,
        @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable String description,
        boolean managed,
        @JsonInclude(JsonInclude.Include.NON_EMPTY) List<Response> children
    ) {
        static Response from(RoleInfo role) {
            return new Response(
                role.id(),
                role.code(),
                role.displayName(),
                role.description(),
                role.managed(),
                role.children().stream().map(Response::from).toList()
            );
        }
    }

    @Schema(name = "RoleDetail", description = "A Role with its child Roles and Statements.")
    record Detail(
        UUID id,
        String code,
        String displayName,
        @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable String description,
        boolean managed,
        AccessSet roles,
        StatementSet statements
    ) {
        static Detail from(RoleInfo role, AccessSet roles, StatementSet statements) {
            return new Detail(
                role.id(),
                role.code(),
                role.displayName(),
                role.description(),
                role.managed(),
                roles,
                statements
            );
        }
    }

    @Schema(name = "CreateRoleRequest")
    record Request(
        @NotBlank @Size(max = MAX_NAME_LENGTH) @Nullable String code,
        @NotBlank @Size(max = MAX_NAME_LENGTH) @Nullable String displayName,
        @Size(max = MAX_DESCRIPTION_LENGTH) @Nullable String description,
        @Nullable Set<@NotNull UUID> roleIds,
        @Nullable Set<@NotNull UUID> statementIds
    ) {}

    @Schema(name = "ReplaceRoleStatementsRequest")
    record StatementAssignmentRequest(@Nullable Set<@NotNull UUID> statementIds) {}

    @Schema(
        name = "UpdateRoleRequest",
        description = "Changes to a Role. Omitted fields stay as they are, an empty description clears it, and a present Role or Statement list replaces the current assignments."
    )
    record UpdateRequest(
        @Size(max = MAX_NAME_LENGTH) @Nullable String displayName,
        @Size(max = MAX_DESCRIPTION_LENGTH) @Nullable String description,
        @Nullable Set<@NotNull UUID> roleIds,
        @Nullable Set<@NotNull UUID> statementIds
    ) {}
}
