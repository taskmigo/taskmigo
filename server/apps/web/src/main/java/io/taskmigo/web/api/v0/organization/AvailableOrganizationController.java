package io.taskmigo.web.api.v0.organization;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.AuthorizationRequest;
import io.taskmigo.authorization.request.application.api.AccessibleScopes;
import io.taskmigo.organization.application.api.OrganizationService;
import io.taskmigo.organization.model.OrganizationInfo;
import io.taskmigo.web.api.v0.support.response.ApiResponse;
import io.taskmigo.web.api.v0.support.response.ApiResponseFactory;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiCommonErrors;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/// Tells signed-in Users in which Organizations they have access, so that they can switch between them.
///
/// Everybody may ask, because the answer only holds what the same User could find out by trying.
@RestController
@RequestMapping(version = "0", produces = MediaType.APPLICATION_JSON_VALUE)
@OpenApiCommonErrors
@Tag(name = "Organization")
class AvailableOrganizationController {

    /// An Organization is available when the User may open at least one of its pages.
    private static final List<AuthorizationRequest> PAGES = Stream.of(
        "/api/v0/tickets",
        "/api/v0/ticket-types",
        "/api/v0/ticket-fields",
        "/api/v0/groups",
        "/api/v0/roles",
        "/api/v0/statements"
    )
        .map(path -> new AuthorizationRequest("GET", path, Map.of()))
        .toList();

    private final OrganizationService organizations;
    private final AccessibleScopes accessible;
    private final ApiResponseFactory responses;

    AvailableOrganizationController(
        OrganizationService organizations,
        AccessibleScopes accessible,
        ApiResponseFactory responses
    ) {
        this.organizations = organizations;
        this.accessible = accessible;
        this.responses = responses;
    }

    @GetMapping("/me/organizations")
    @Operation(
        summary = "List the Organizations that the signed-in user can open, including archived ones",
        operationId = "listAvailableOrganizations"
    )
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<List<Response>, ApiResponse.BasicMeta>> list(JwtAuthenticationToken authentication) {
        List<OrganizationInfo> all = this.organizations.list();
        String username = authentication.getToken().getClaimAsString("principal_username");
        Set<UUID> available = this.accessible
            .among(
                all
                    .stream()
                    .map(organization -> AccessScope.organization(organization.id()))
                    .toList(),
                new AuthorizationPrincipal(
                    UUID.fromString(Objects.requireNonNull(authentication.getToken().getClaimAsString("user_id"))),
                    username == null ? authentication.getName() : username
                ),
                PAGES
            )
            .stream()
            .map(AccessScope::id)
            .collect(Collectors.toSet());
        return this.responses.ok(
            all
                .stream()
                .filter(organization -> available.contains(organization.id()))
                .map(organization -> Response.from(organization, available))
                .toList(),
            "resource.organization.available.listed",
            "Available Organizations listed"
        );
    }

    @Schema(name = "AvailableOrganization")
    record Response(
        UUID id,
        String key,
        String name,
        @Schema(description = "The Organization directly above, or null when it is not available or there is none")
        @Nullable
        UUID parentId,
        OrganizationController.Status status
    ) {
        static Response from(OrganizationInfo organization, Set<UUID> available) {
            UUID parentId = organization.parentId();
            return new Response(
                organization.id(),
                organization.key(),
                organization.name(),
                parentId != null && available.contains(parentId) ? parentId : null,
                organization.active() ? OrganizationController.Status.ACTIVE : OrganizationController.Status.ARCHIVED
            );
        }
    }
}
