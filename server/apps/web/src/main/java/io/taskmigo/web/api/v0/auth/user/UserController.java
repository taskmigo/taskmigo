package io.taskmigo.web.api.v0.auth.user;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.request.AuthorizationContext;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.identity.membership.application.api.MembershipService;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.identity.user.application.api.UserManagingOrganizationService;
import io.taskmigo.identity.user.application.api.UserRegistrationService;
import io.taskmigo.identity.user.application.api.UserService;
import io.taskmigo.identity.user.application.api.UserUpdateService;
import io.taskmigo.organization.application.api.OrganizationService;
import io.taskmigo.organization.model.OrganizationInfo;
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
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.net.URI;
import java.time.Instant;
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
import org.springframework.web.bind.annotation.PutMapping;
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
    private final MembershipService memberships;
    private final AccessAssembler access;
    private final UserRegistrationService registrations;
    private final UserUpdateService updates;
    private final UserManagingOrganizationService managingOrganizations;
    private final OrganizationService organizations;
    private final ListQueryResolver queryResolver;
    private final ObjectAuthorizationResolver objectAuthorization;
    private final ApiResponseFactory responses;

    UserController(
        UserService users,
        MembershipService memberships,
        AccessAssembler access,
        UserRegistrationService registrations,
        UserUpdateService updates,
        UserManagingOrganizationService managingOrganizations,
        OrganizationService organizations,
        ListQueryResolver queryResolver,
        ObjectAuthorizationResolver objectAuthorization,
        ApiResponseFactory responses
    ) {
        this.users = users;
        this.memberships = memberships;
        this.access = access;
        this.registrations = registrations;
        this.updates = updates;
        this.managingOrganizations = managingOrganizations;
        this.organizations = organizations;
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
        AccessAssembler.Result access = this.access.assembleForUser(
            this.memberships.groupsForUser(AccessScope.INSTANCE, userId),
            this.users.roleIds(userId)
        );
        UUID managingId = user.managingOrganizationId();
        ManagingOrganization managing =
            managingId == null
                ? null
                : this.organizations.find(managingId).map(ManagingOrganization::from).orElse(null);
        return this.responses.ok(
            Detail.from(user, access.groups(), access.roles(), managing),
            "resource.user.read",
            "User read"
        );
    }

    @PutMapping(value = "/users/{userId}/managing-organization", consumes = MediaType.APPLICATION_JSON_VALUE)
    @QueryOperation("identity.users.managing-organization")
    @Operation(summary = "Set the managing Organization of a user", operationId = "setUserManagingOrganization")
    @OpenApiNotFound
    @OpenApiConflict
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Void, ApiResponse.BasicMeta>> setManagingOrganization(
        @PathVariable UUID userId,
        @Valid @RequestBody ManagingOrganizationRequest request,
        JwtAuthenticationToken authentication,
        HttpServletRequest httpRequest
    ) {
        ResolvedObjectAuthorization<UserInfo> authorization = this.objectAuthorization.resolve();
        AuditContexts.run(RequestAuditContexts.of(authentication, httpRequest), () ->
            this.managingOrganizations.set(
                userId,
                authorization.predicate(),
                request.organizationId(),
                request.expectedOrganizationId()
            )
        );
        return this.responses.ok("resource.user.managing-organization.set", "Managing organization set");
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
        HttpServletRequest httpRequest,
        AuthorizationContext context
    ) {
        ResolvedObjectAuthorization<UserInfo> authorization = this.objectAuthorization.resolve();
        AuditContexts.run(RequestAuditContexts.of(authentication, httpRequest), () ->
            this.updates.update(
                userId,
                authorization.predicate(),
                request.emails(),
                request.firstName(),
                request.lastName(),
                request.roleIds(),
                request.groupIds(),
                context.delegation()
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
        AuditContexts.run(RequestAuditContexts.of(authentication, request), () ->
            this.users.delete(userId, authorization.predicate())
        );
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
        HttpServletRequest httpRequest,
        AuthorizationContext context
    ) {
        UUID id = AuditContexts.call(RequestAuditContexts.of(authentication, httpRequest), () ->
            this.registrations.register(
                request.username(),
                request.emails(),
                request.firstName(),
                request.lastName(),
                request.roleIds(),
                request.groupIds(),
                context.delegation()
            )
        );
        return this.responses.created(
            URI.create("/api/v0/users/" + id),
            Map.of("id", id),
            "resource.user.created",
            "User created"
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
        AccessSet groups,
        AccessSet roles,
        @Nullable ManagingOrganization managingOrganization
    ) {
        static Detail from(
            UserInfo user,
            AccessSet groups,
            AccessSet roles,
            @Nullable ManagingOrganization managingOrganization
        ) {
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
                roles,
                managingOrganization
            );
        }
    }

    @Schema(
        name = "ManagingOrganization",
        description = "The Organization that is responsible for the account. It gives nobody any access."
    )
    record ManagingOrganization(UUID id, String key, String name, boolean archived) {
        static ManagingOrganization from(OrganizationInfo organization) {
            return new ManagingOrganization(
                organization.id(),
                organization.key(),
                organization.name(),
                !organization.active()
            );
        }
    }

    @Schema(
        name = "SetManagingOrganizationRequest",
        description = "The managing Organization as it should be and as it was read. Absent means the Instance."
    )
    record ManagingOrganizationRequest(@Nullable UUID organizationId, @Nullable UUID expectedOrganizationId) {}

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
