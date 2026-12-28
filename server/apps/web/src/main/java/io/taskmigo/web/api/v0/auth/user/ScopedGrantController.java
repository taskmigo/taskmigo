package io.taskmigo.web.api.v0.auth.user;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.request.AuthorizationContext;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.identity.user.GrantHolder;
import io.taskmigo.identity.user.ScopedGrants;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.identity.user.application.api.ScopedGrantService;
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
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiNotFound;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiUnsupportedMediaType;
import io.taskmigo.web.security.accessscope.SelectedAccessScope;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/// Reads and changes what a User has in an Organization or a Project. What they have in the Instance changes with the
/// User.
@RestController
@RequestMapping(version = "0", produces = MediaType.APPLICATION_JSON_VALUE)
@OpenApiCommonErrors
@Tag(name = "Grant")
class ScopedGrantController {

    private final ScopedGrantService grants;
    private final AccessAssembler access;
    private final ListQueryResolver queryResolver;
    private final ObjectAuthorizationResolver objectAuthorization;
    private final ApiResponseFactory responses;

    ScopedGrantController(
        ScopedGrantService grants,
        AccessAssembler access,
        ListQueryResolver queryResolver,
        ObjectAuthorizationResolver objectAuthorization,
        ApiResponseFactory responses
    ) {
        this.grants = grants;
        this.access = access;
        this.queryResolver = queryResolver;
        this.objectAuthorization = objectAuthorization;
        this.responses = responses;
    }

    @GetMapping("/grants/users")
    @QueryOperation("identity.users.grants.list")
    @Operation(
        summary = "List the users who have something in an organization or project",
        operationId = "listScopedUserGrants"
    )
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<List<HolderResponse>, ApiResponse.OffsetMeta>> list(
        @ParameterObject @Valid OffsetPageRequest pagination,
        @ParameterObject @Valid ListQueryOptions query,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        ListQuerySpec<UserInfo> filter = this.queryResolver.resolve(query);
        ResolvedObjectAuthorization<UserInfo> authorization = this.objectAuthorization.resolve();
        OffsetPage<GrantHolder> holders = this.grants.list(
            accessScope,
            pagination.getPage(),
            pagination.getPageSize(),
            filter,
            authorization.predicate()
        );
        Map<UUID, AccessSet.Reference> groups = this.access.groups(ids(holders, holder -> holder.grants().groupIds()));
        Map<UUID, AccessSet.Reference> roles = this.access.roles(ids(holders, holder -> holder.grants().roleIds()));
        return this.responses.ok(
            holders
                .items()
                .stream()
                .map(holder ->
                    new HolderResponse(
                        holder.user().id(),
                        holder.user().username(),
                        holder.user().displayName(),
                        named(holder.grants().groupIds(), groups),
                        named(holder.grants().roleIds(), roles)
                    )
                )
                .toList(),
            new ApiResponse.OffsetPagination(pagination, holders),
            "resource.grant.listed",
            "Grants listed"
        );
    }

    @GetMapping("/grants/users/{userId}")
    @QueryOperation("identity.users.grants.read")
    @Operation(summary = "Get what a user has in an organization or project", operationId = "readScopedUserGrants")
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Response, ApiResponse.BasicMeta>> read(
        @PathVariable UUID userId,
        @SelectedAccessScope(required = true) AccessScope accessScope
    ) {
        ResolvedObjectAuthorization<UserInfo> authorization = this.objectAuthorization.resolve();
        ScopedGrants held = this.grants.read(accessScope, userId, authorization.predicate());
        AccessAssembler.Result result = this.access.assemble(held.groupIds(), held.roleIds());
        return this.responses.ok(
            new Response(held.userId(), result.groups(), result.roles()),
            "resource.grant.read",
            "Grants read"
        );
    }

    @PatchMapping(value = "/grants/users/{userId}", consumes = MediaType.APPLICATION_JSON_VALUE)
    @QueryOperation("identity.users.grants.update")
    @Operation(
        summary = "Replace what a user has in an organization or project",
        operationId = "updateScopedUserGrants"
    )
    @OpenApiNotFound
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Void, ApiResponse.BasicMeta>> update(
        @PathVariable UUID userId,
        @Valid @RequestBody UpdateRequest request,
        JwtAuthenticationToken authentication,
        HttpServletRequest httpRequest,
        @SelectedAccessScope(required = true) AccessScope accessScope,
        AuthorizationContext context
    ) {
        ResolvedObjectAuthorization<UserInfo> authorization = this.objectAuthorization.resolve();
        AuditContexts.run(RequestAuditContexts.of(authentication, httpRequest), () ->
            this.grants.replace(
                accessScope,
                UUID.fromString(Objects.requireNonNull(authentication.getToken().getClaimAsString("user_id"))),
                userId,
                authorization.predicate(),
                request.roleIds(),
                request.groupIds(),
                context.delegation()
            )
        );
        return this.responses.ok("resource.grant.updated", "Grants updated");
    }

    private static Set<UUID> ids(OffsetPage<GrantHolder> holders, Function<GrantHolder, Set<UUID>> part) {
        return holders
            .items()
            .stream()
            .flatMap(holder -> part.apply(holder).stream())
            .collect(Collectors.toSet());
    }

    private static List<AccessSet.Reference> named(Set<UUID> ids, Map<UUID, AccessSet.Reference> known) {
        return ids
            .stream()
            .map(known::get)
            .filter(Objects::nonNull)
            .sorted(Comparator.comparing(AccessSet.Reference::displayName).thenComparing(AccessSet.Reference::code))
            .toList();
    }

    @Schema(
        name = "ScopedGrantHolder",
        description = "A User with the Groups and Roles assigned to them directly in one Organization or Project."
    )
    record HolderResponse(
        UUID userId,
        String username,
        String displayName,
        List<AccessSet.Reference> groups,
        List<AccessSet.Reference> roles
    ) {}

    @Schema(name = "ScopedUserGrants", description = "The Groups and Roles of a User in one Organization or Project.")
    record Response(UUID userId, AccessSet groups, AccessSet roles) {}

    @Schema(
        name = "UpdateScopedUserGrantsRequest",
        description = "Changes to what a User has in one Organization or Project. An omitted list stays as it is; a present one replaces the current assignments."
    )
    record UpdateRequest(@Nullable Set<@NotNull UUID> roleIds, @Nullable Set<@NotNull UUID> groupIds) {}
}
