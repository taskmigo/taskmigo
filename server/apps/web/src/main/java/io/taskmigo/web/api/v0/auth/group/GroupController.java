package io.taskmigo.web.api.v0.auth.group;

import com.fasterxml.jackson.annotation.JsonInclude;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.request.AuthorizationContext;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.identity.group.GroupInfo;
import io.taskmigo.identity.group.application.api.GroupManagementService;
import io.taskmigo.identity.group.application.api.GroupService;
import io.taskmigo.query.ListQuerySpec;
import io.taskmigo.query.QueryOperation;
import io.taskmigo.web.api.support.objectauthorization.ObjectAuthorizationResolver;
import io.taskmigo.web.api.support.objectauthorization.ResolvedObjectAuthorization;
import io.taskmigo.web.api.support.query.ListQueryOptions;
import io.taskmigo.web.api.support.query.ListQueryResolver;
import io.taskmigo.web.api.v0.support.access.AccessAssembler;
import io.taskmigo.web.api.v0.support.access.AccessSet;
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
@Tag(name = "Group")
class GroupController {

    private static final int MAX_NAME_LENGTH = 200;
    private static final int MAX_DESCRIPTION_LENGTH = 1000;

    private final GroupService groups;
    private final GroupManagementService management;
    private final AccessAssembler access;
    private final ListQueryResolver queryResolver;
    private final ObjectAuthorizationResolver objectAuthorization;
    private final ApiResponseFactory responses;

    GroupController(
        GroupService groups,
        GroupManagementService management,
        AccessAssembler access,
        ListQueryResolver queryResolver,
        ObjectAuthorizationResolver objectAuthorization,
        ApiResponseFactory responses
    ) {
        this.groups = groups;
        this.management = management;
        this.access = access;
        this.queryResolver = queryResolver;
        this.objectAuthorization = objectAuthorization;
        this.responses = responses;
    }

    @GetMapping("/groups")
    @QueryOperation("identity.groups.list")
    @Operation(summary = "List groups")
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<List<Response>, ApiResponse.OffsetMeta>> list(
        @ParameterObject @Valid OffsetPageRequest pagination,
        @ParameterObject @Valid ListQueryOptions query,
        @SelectedAccessScope AccessScope accessScope
    ) {
        ListQuerySpec<GroupInfo> filter = this.queryResolver.resolve(query);
        ResolvedObjectAuthorization<GroupInfo> authorization = this.objectAuthorization.resolve();
        OffsetPage<GroupInfo> groups = this.groups.list(
            accessScope,
            pagination.getPage(),
            pagination.getPageSize(),
            filter,
            authorization.predicate()
        );
        return this.responses.ok(
            groups.items().stream().map(Response::from).toList(),
            new ApiResponse.OffsetPagination(pagination, groups),
            "resource.group.listed",
            "Groups listed"
        );
    }

    @GetMapping("/groups/{groupId}")
    @QueryOperation("identity.groups.read")
    @Operation(summary = "Get a group", operationId = "readGroup")
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Detail, ApiResponse.BasicMeta>> read(
        @PathVariable UUID groupId,
        @SelectedAccessScope AccessScope accessScope
    ) {
        ResolvedObjectAuthorization<GroupInfo> authorization = this.objectAuthorization.resolve();
        GroupInfo group = this.groups.read(accessScope, groupId, authorization.predicate());
        AccessAssembler.Result access = this.access.assemble(
            group.children().stream().map(GroupInfo::id).toList(),
            this.groups.roleIds(groupId)
        );
        return this.responses.ok(
            Detail.from(group, access.groups(), access.roles()),
            "resource.group.read",
            "Group read"
        );
    }

    @PatchMapping(value = "/groups/{groupId}", consumes = MediaType.APPLICATION_JSON_VALUE)
    @QueryOperation("identity.groups.update")
    @Operation(summary = "Update a group", operationId = "updateGroup")
    @OpenApiNotFound
    @OpenApiConflict
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Void, ApiResponse.BasicMeta>> update(
        @PathVariable UUID groupId,
        @Valid @RequestBody UpdateRequest request,
        JwtAuthenticationToken authentication,
        HttpServletRequest httpRequest,
        @SelectedAccessScope AccessScope accessScope,
        AuthorizationContext context
    ) {
        ResolvedObjectAuthorization<GroupInfo> authorization = this.objectAuthorization.resolve();
        AuditContexts.run(RequestAuditContexts.of(authentication, httpRequest), () ->
            this.management.update(
                accessScope,
                groupId,
                authorization.predicate(),
                request.displayName(),
                request.description(),
                request.groupIds(),
                request.roleIds(),
                context.delegation()
            )
        );
        return this.responses.ok("resource.group.updated", "Group updated");
    }

    @DeleteMapping("/groups/{groupId}")
    @QueryOperation("identity.groups.delete")
    @Operation(summary = "Delete a group", operationId = "deleteGroup")
    @OpenApiNotFound
    @OpenApiConflict
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Void, ApiResponse.BasicMeta>> delete(
        @PathVariable UUID groupId,
        JwtAuthenticationToken authentication,
        HttpServletRequest httpRequest,
        @SelectedAccessScope AccessScope accessScope,
        AuthorizationContext context
    ) {
        ResolvedObjectAuthorization<GroupInfo> authorization = this.objectAuthorization.resolve();
        AuditContexts.run(RequestAuditContexts.of(authentication, httpRequest), () ->
            this.management.delete(accessScope, groupId, authorization.predicate(), context.delegation())
        );
        return this.responses.ok("resource.group.deleted", "Group deleted");
    }

    @PostMapping(value = "/groups", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Create a group")
    @OpenApiConflict
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.CREATED)
    ResponseEntity<ApiResponse<Map<String, UUID>, ApiResponse.BasicMeta>> create(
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
                request.groupIds(),
                request.roleIds(),
                context.delegation()
            )
        );
        return this.responses.created(
            URI.create("/api/v0/groups/" + id),
            Map.of("id", id),
            "resource.group.created",
            "Group created"
        );
    }

    @Schema(name = "GroupInfo")
    record Response(
        UUID id,
        String code,
        String displayName,
        @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable String description,
        boolean managed,
        @Schema(description = "Whether every User belongs to this Group.") boolean mandatory,
        List<Response> children
    ) {
        static Response from(GroupInfo group) {
            return new Response(
                group.id(),
                group.code(),
                group.displayName(),
                group.description(),
                group.managed(),
                group.mandatory(),
                group.children().stream().map(Response::from).toList()
            );
        }
    }

    @Schema(name = "GroupDetail", description = "A Group with its child Groups and Roles.")
    record Detail(
        UUID id,
        String code,
        String displayName,
        @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable String description,
        boolean managed,
        AccessSet groups,
        AccessSet roles
    ) {
        static Detail from(GroupInfo group, AccessSet groups, AccessSet roles) {
            return new Detail(
                group.id(),
                group.code(),
                group.displayName(),
                group.description(),
                group.managed(),
                groups,
                roles
            );
        }
    }

    @Schema(name = "CreateGroupRequest")
    record Request(
        @NotBlank @Size(max = MAX_NAME_LENGTH) @Nullable String code,
        @NotBlank @Size(max = MAX_NAME_LENGTH) @Nullable String displayName,
        @Size(max = MAX_DESCRIPTION_LENGTH) @Nullable String description,
        @Nullable Set<@NotNull UUID> groupIds,
        @Nullable Set<@NotNull UUID> roleIds
    ) {}

    @Schema(
        name = "UpdateGroupRequest",
        description = "Changes to a Group. Omitted fields stay as they are, an empty description clears it, and a present Role or Group list replaces the current assignments."
    )
    record UpdateRequest(
        @Size(max = MAX_NAME_LENGTH) @Nullable String displayName,
        @Size(max = MAX_DESCRIPTION_LENGTH) @Nullable String description,
        @Nullable Set<@NotNull UUID> groupIds,
        @Nullable Set<@NotNull UUID> roleIds
    ) {}
}
