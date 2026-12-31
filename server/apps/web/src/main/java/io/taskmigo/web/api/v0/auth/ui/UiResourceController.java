package io.taskmigo.web.api.v0.auth.ui;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.application.api.AccessibleScopes;
import io.taskmigo.authorization.ui.application.api.UiAccess;
import io.taskmigo.authorization.ui.application.api.UiResourceCatalog;
import io.taskmigo.web.api.support.OrganizationPages;
import io.taskmigo.web.api.support.ProjectPages;
import io.taskmigo.web.api.v0.support.response.ApiResponse;
import io.taskmigo.web.api.v0.support.response.ApiResponseFactory;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiCommonErrors;
import io.taskmigo.web.security.accessscope.SelectedAccessScope;
import java.io.Serial;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/// Tells the web application which of its parts the signed-in User may see, and lets editors pick them.
///
/// Seeing a part is no permission: every operation that it calls is authorized on its own.
@RestController
@RequestMapping(version = "0", produces = MediaType.APPLICATION_JSON_VALUE)
@OpenApiCommonErrors
@Tag(name = "User interface")
class UiResourceController {

    private final UiAccess access;
    private final UiResourceCatalog catalog;
    private final AccessibleScopes accessible;
    private final ApiResponseFactory responses;

    UiResourceController(
        UiAccess access,
        UiResourceCatalog catalog,
        AccessibleScopes accessible,
        ApiResponseFactory responses
    ) {
        this.access = access;
        this.catalog = catalog;
        this.accessible = accessible;
        this.responses = responses;
    }

    @GetMapping("/ui-access")
    @Operation(
        summary = "List the parts of the user interface that the signed-in user may see",
        operationId = "getUiAccess"
    )
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Access, ApiResponse.BasicMeta>> access(
        JwtAuthenticationToken authentication,
        @SelectedAccessScope(readOnly = true) AccessScope accessScope
    ) {
        AuthorizationPrincipal principal = principal(authentication);
        // Anyone may ask, so an Organization or Project that the User cannot open must look like one that does not exist.
        if (!accessScope.isInstance() && !this.opens(principal, accessScope, false)) {
            throw new UnopenedScopeException();
        }
        List<String> allowed = this.access.allowed(principal, accessScope);
        if (!accessScope.isInstance() && !this.opens(principal, accessScope, true)) {
            allowed = allowed
                .stream()
                .filter(id -> !this.catalog.isFamilyMember(id))
                .toList();
        }
        return this.responses.ok(
            new Access(this.catalog.version(), allowed),
            "resource.ui-access.read",
            "UI access read"
        );
    }

    @GetMapping("/ui-resources")
    @Operation(
        summary = "List the parts of the user interface that Statements can target",
        operationId = "listUiResources"
    )
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Resources, ApiResponse.BasicMeta>> resources(
        @SelectedAccessScope(readOnly = true) AccessScope accessScope
    ) {
        return this.responses.ok(
            new Resources(
                this.catalog.version(),
                this.catalog
                    .resources(accessScope)
                    .stream()
                    .map(resource -> Item.of(resource.id(), resource.label(), resource.context().name()))
                    .toList(),
                this.catalog
                    .families()
                    .stream()
                    .map(family -> Item.of(family.id(), family.label(), family.context().name()))
                    .toList()
            ),
            "resource.ui-resource.listed",
            "UI resources listed"
        );
    }

    /// Answers with the words that the security filter uses for an Organization that does not exist.
    @ExceptionHandler(UnopenedScopeException.class)
    ResponseEntity<ApiResponse<Void, ApiResponse.BasicMeta>> refuseUnopenedScope() {
        String message = "Access is forbidden";
        return this.responses.failure(
            HttpStatus.FORBIDDEN,
            "security.forbidden",
            message,
            new ApiResponse.Error("FORBIDDEN", message, null)
        );
    }

    private boolean opens(AuthorizationPrincipal principal, AccessScope accessScope, boolean withFields) {
        boolean project = accessScope.type() == AccessScope.Type.PROJECT;
        var pages = withFields
            ? project
                ? ProjectPages.WITH_FIELDS
                : OrganizationPages.WITH_FIELDS
            : project
              ? ProjectPages.ANY
              : OrganizationPages.ANY;
        return !this.accessible.among(List.of(accessScope), principal, pages).isEmpty();
    }

    private static AuthorizationPrincipal principal(JwtAuthenticationToken authentication) {
        String username = authentication.getToken().getClaimAsString("principal_username");
        return new AuthorizationPrincipal(
            UUID.fromString(Objects.requireNonNull(authentication.getToken().getClaimAsString("user_id"))),
            username == null ? authentication.getName() : username
        );
    }

    private static final class UnopenedScopeException extends RuntimeException {

        @Serial
        private static final long serialVersionUID = 1L;
    }

    @Schema(name = "UiAccess")
    record Access(
        @Schema(description = "Changes when the parts that the server knows change") String manifestVersion,
        @Schema(description = "The names of the parts that the user may see; anything else is hidden")
        List<String> allowed
    ) {}

    @Schema(name = "UiResources")
    record Resources(String manifestVersion, List<Item> resources, List<Item> families) {}

    @Schema(name = "UiResource")
    record Item(
        String id,
        String label,
        @Schema(allowableValues = { "instance", "organization", "project", "work" }) String context
    ) {
        static Item of(String id, String label, String context) {
            return new Item(id, label, context.toLowerCase(Locale.ROOT));
        }
    }
}
