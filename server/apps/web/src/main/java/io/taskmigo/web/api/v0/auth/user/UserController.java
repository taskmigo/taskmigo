package io.taskmigo.web.api.v0.auth.user;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.identity.user.application.api.UserRegistrationService;
import io.taskmigo.identity.user.application.api.UserService;
import io.taskmigo.identity.user.application.api.UserUpdateService;
import io.taskmigo.query.ListQuerySpec;
import io.taskmigo.query.QueryOperation;
import io.taskmigo.web.api.support.objectauthorization.ObjectAuthorizationResolver;
import io.taskmigo.web.api.support.objectauthorization.ResolvedObjectAuthorization;
import io.taskmigo.web.api.support.query.ListQueryOptions;
import io.taskmigo.web.api.support.query.ListQueryResolver;
import io.taskmigo.web.api.v0.support.pagination.OffsetPageRequest;
import io.taskmigo.web.api.v0.support.response.ApiResponse;
import io.taskmigo.web.api.v0.support.response.ApiResponseFactory;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiCommonErrors;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiConflict;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiNotFound;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiUnsupportedMediaType;
import io.taskmigo.web.request.RequestIds;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.net.URI;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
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
@Tag(name = "User")
class UserController {

    private final UserService users;
    private final UserAccessAssembler access;
    private final UserRegistrationService registrations;
    private final UserUpdateService updates;
    private final ListQueryResolver queryResolver;
    private final ObjectAuthorizationResolver objectAuthorization;
    private final ApiResponseFactory responses;

    UserController(
        UserService users,
        UserAccessAssembler access,
        UserRegistrationService registrations,
        UserUpdateService updates,
        ListQueryResolver queryResolver,
        ObjectAuthorizationResolver objectAuthorization,
        ApiResponseFactory responses
    ) {
        this.users = users;
        this.access = access;
        this.registrations = registrations;
        this.updates = updates;
        this.queryResolver = queryResolver;
        this.objectAuthorization = objectAuthorization;
        this.responses = responses;
    }

    @GetMapping("/users")
    @QueryOperation("identity.users.list")
    @Operation(summary = "List users")
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<List<Response>, ApiResponse.OffsetMeta>> list(
        @ParameterObject @Valid OffsetPageRequest pagination,
        @ParameterObject @Valid ListQueryOptions query
    ) {
        ListQuerySpec<UserInfo> filter = this.queryResolver.resolve(query);
        ResolvedObjectAuthorization<UserInfo> authorization = this.objectAuthorization.resolve();
        OffsetPage<UserInfo> users = this.users.list(
            pagination.getPage(),
            pagination.getPageSize(),
            filter,
            authorization.predicate()
        );
        return this.responses.ok(
            users.items().stream().map(Response::from).toList(),
            new ApiResponse.OffsetPagination(pagination, users),
            "resource.user.listed",
            "Users listed"
        );
    }

    @GetMapping("/users/{userId}")
    @QueryOperation("identity.users.read")
    @Operation(summary = "Get a user", operationId = "readUser")
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Detail, ApiResponse.BasicMeta>> read(@PathVariable UUID userId) {
        ResolvedObjectAuthorization<UserInfo> authorization = this.objectAuthorization.resolve();
        UserInfo user = this.users.read(userId, authorization.predicate());
        UserAccessAssembler.Result access = this.access.assemble(userId);
        return this.responses.ok(Detail.from(user, access.groups(), access.roles()), "resource.user.read", "User read");
    }

    @PatchMapping(value = "/users/{userId}", consumes = MediaType.APPLICATION_JSON_VALUE)
    @QueryOperation("identity.users.update")
    @Operation(summary = "Update a user")
    @OpenApiNotFound
    @OpenApiConflict
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Void, ApiResponse.BasicMeta>> update(
        @PathVariable UUID userId,
        @Valid @RequestBody UpdateRequest request,
        JwtAuthenticationToken authentication,
        HttpServletRequest httpRequest
    ) {
        ResolvedObjectAuthorization<UserInfo> authorization = this.objectAuthorization.resolve();
        AuditContexts.run(context(authentication, httpRequest), () ->
            this.updates.update(
                userId,
                authorization.predicate(),
                request.emails(),
                request.firstName(),
                request.lastName(),
                request.roleIds(),
                request.groupIds()
            )
        );
        return this.responses.ok("resource.user.updated", "User updated");
    }

    @DeleteMapping("/users/{userId}")
    @QueryOperation("identity.users.delete")
    @Operation(summary = "Delete a user")
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Void, ApiResponse.BasicMeta>> delete(
        @PathVariable UUID userId,
        JwtAuthenticationToken authentication,
        HttpServletRequest request
    ) {
        ResolvedObjectAuthorization<UserInfo> authorization = this.objectAuthorization.resolve();
        AuditContexts.run(context(authentication, request), () -> this.users.delete(userId, authorization.predicate()));
        return this.responses.ok("resource.user.deleted", "User deleted");
    }

    @PostMapping(value = "/users", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Create a new user")
    @OpenApiConflict
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.CREATED)
    ResponseEntity<ApiResponse<Map<String, UUID>, ApiResponse.BasicMeta>> create(
        @Valid @RequestBody Request request,
        JwtAuthenticationToken authentication,
        HttpServletRequest httpRequest
    ) {
        UUID id = AuditContexts.call(context(authentication, httpRequest), () ->
            this.registrations.register(
                request.username(),
                request.emails(),
                request.firstName(),
                request.lastName(),
                request.roleIds(),
                request.groupIds()
            )
        );
        return this.responses.created(
            URI.create("/api/v0/users/" + id),
            Map.of("id", id),
            "resource.user.created",
            "User created"
        );
    }

    private static AuditContext context(JwtAuthenticationToken authentication, HttpServletRequest request) {
        String userId = Objects.requireNonNull(authentication.getToken().getClaimAsString("user_id"));
        String username = authentication.getToken().getClaimAsString("principal_username");
        return AuditContext.user(
            UUID.fromString(userId),
            username == null ? authentication.getName() : username,
            AuditExecutor.web("web"),
            AuditCause.request(RequestIds.of(request).toString())
        );
    }

    @Schema(name = "UserInfo")
    record Response(
        UUID id,
        String username,
        String firstName,
        String lastName,
        Set<String> emails,
        String displayName,
        @Schema(allowableValues = { "ACTIVE", "SUSPENDED", "DISABLED", "RETAINED" }) String status,
        @Nullable Instant retainedAt
    ) {
        static Response from(UserInfo user) {
            return new Response(
                user.id(),
                user.username(),
                user.firstName(),
                user.lastName(),
                user.emails(),
                user.displayName(),
                user.status().name(),
                user.retainedAt()
            );
        }
    }

    @Schema(name = "AccessReference", description = "A Group or Role the User is assigned directly.")
    record Reference(UUID id, String code, String displayName) {}

    @Schema(name = "AccessVia", description = "A directly assigned Group or Role that leads to this inherited entry.")
    record Via(@Schema(allowableValues = { "GROUP", "ROLE" }) String kind, UUID id, String displayName) {}

    @Schema(name = "AccessInherited", description = "A Group or Role the User only has through another assignment.")
    record Inherited(UUID id, String code, String displayName, List<Via> via) {}

    @Schema(name = "AccessSet", description = "Direct assignments, kept apart from what is only inherited.")
    record Access(List<Reference> assigned, List<Inherited> inherited) {}

    @Schema(name = "UserDetail")
    record Detail(
        UUID id,
        String username,
        String firstName,
        String lastName,
        Set<String> emails,
        String displayName,
        @Schema(allowableValues = { "ACTIVE", "SUSPENDED", "DISABLED", "RETAINED" }) String status,
        @Nullable Instant retainedAt,
        Access groups,
        Access roles
    ) {
        static Detail from(UserInfo user, Access groups, Access roles) {
            return new Detail(
                user.id(),
                user.username(),
                user.firstName(),
                user.lastName(),
                user.emails(),
                user.displayName(),
                user.status().name(),
                user.retainedAt(),
                groups,
                roles
            );
        }
    }

    @Schema(name = "CreateUserRequest")
    record Request(
        @NotBlank @Nullable String username,
        @Nullable Set<@Email @NotBlank String> emails,
        @NotBlank @Nullable String firstName,
        @NotBlank @Nullable String lastName,
        @Nullable Set<@NotNull UUID> roleIds,
        @Nullable Set<@NotNull UUID> groupIds
    ) {}

    @Schema(
        name = "UpdateUserRequest",
        description = "Changes to a user. Omitted fields stay as they are; a present Role or Group list replaces the current assignments."
    )
    record UpdateRequest(
        @Nullable String firstName,
        @Nullable String lastName,
        @Nullable Set<@Email @NotBlank String> emails,
        @Nullable Set<@NotNull UUID> roleIds,
        @Nullable Set<@NotNull UUID> groupIds
    ) {}
}
