package io.taskmigo.web.api.v0.language;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.request.AuthorizationEvidence;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.AuthorizationRequest;
import io.taskmigo.authorization.request.application.api.RequestAuthorization;
import io.taskmigo.query.FilterAnalysis;
import io.taskmigo.query.FilterByCompiler;
import io.taskmigo.query.QueryLanguageSchema;
import io.taskmigo.web.api.support.query.QueryRequestContextResolver;
import io.taskmigo.web.api.support.query.ResolvedQueryRequestContext;
import io.taskmigo.web.api.v0.support.response.ApiResponse;
import io.taskmigo.web.api.v0.support.response.ApiResponseFactory;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiCommonErrors;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiNotFound;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiUnsupportedMediaType;
import io.taskmigo.web.security.accessscope.AccessScopeSelection;
import io.taskmigo.web.security.accessscope.SelectedAccessScope;
import io.taskmigo.web.security.objectauthorization.ApiRouteCatalog;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/// Supplies editor assistance for explicitly supported list operations, never resource rows or policy state.
///
/// The selection of the request counts for the list too, so the language of an expression is that of the Organization or
/// Project whose list it filters.
@RestController
@RequestMapping(version = "0", produces = MediaType.APPLICATION_JSON_VALUE)
@OpenApiCommonErrors
@Tag(name = "Language")
class LanguageController {

    // Only public, parameter-free list routes are supported. Never derive a path from caller input.
    private static final Map<String, String> QUERY_ROUTES = Map.of(
        "tickets.list",
        "/api/v0/tickets",
        "identity.users.list",
        "/api/v0/users",
        "identity.groups.list",
        "/api/v0/groups",
        "access-control.roles.list",
        "/api/v0/roles",
        "access-control.statements.list",
        "/api/v0/statements",
        "access-control.acl-logs.list",
        "/api/v0/acl-logs"
    );

    private final QueryRequestContextResolver contexts;
    private final FilterByCompiler filters;
    private final RequestAuthorization authorization;
    private final ApiRouteCatalog routes;
    private final AccessScopeSelection scopes;
    private final ApiResponseFactory responses;

    LanguageController(
        QueryRequestContextResolver contexts,
        FilterByCompiler filters,
        RequestAuthorization authorization,
        ApiRouteCatalog routes,
        AccessScopeSelection scopes,
        ApiResponseFactory responses
    ) {
        this.contexts = contexts;
        this.filters = filters;
        this.authorization = authorization;
        this.routes = routes;
        this.scopes = scopes;
        this.responses = responses;
    }

    @GetMapping("/language/schema")
    @Operation(summary = "Describe the effective Query Schema for an authorized list operation")
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<QueryLanguageSchema, ApiResponse.BasicMeta>> schema(
        @RequestParam String context,
        @SelectedAccessScope(readOnly = true) AccessScope accessScope,
        JwtAuthenticationToken authentication,
        HttpServletRequest request
    ) {
        var resolved = this.authorizedContext(context, authentication, request);
        return this.responses.ok(
            this.filters.describeSchema(resolved.schema(), resolved.queryContext()),
            "language.schema",
            "Query schema resolved"
        );
    }

    @PostMapping(value = "/language/analyze", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Analyze an expression against an authorized list Query Schema")
    @OpenApiNotFound
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<FilterAnalysis, ApiResponse.BasicMeta>> analyze(
        @SelectedAccessScope(readOnly = true) AccessScope accessScope,
        @Valid @RequestBody AnalysisRequest input,
        JwtAuthenticationToken authentication,
        HttpServletRequest request
    ) {
        var resolved = this.authorizedContext(input.context(), authentication, request);
        return this.responses.ok(
            this.filters.analyze(resolved.schema(), resolved.queryContext(), input.source()),
            "language.analyzed",
            "Expression analyzed"
        );
    }

    private ResolvedQueryRequestContext authorizedContext(
        String context,
        JwtAuthenticationToken authentication,
        HttpServletRequest request
    ) {
        String route = QUERY_ROUTES.get(context);
        // The list may be decided elsewhere than this operation, because Tickets belong to an Organization.
        AccessScope accessScope = Optional.ofNullable(route)
            .flatMap(path -> this.routes.find("GET", path))
            .flatMap(list -> this.scopes.select(request.getQueryString(), list.scopes(), "GET"))
            .orElse(null);
        if (route == null || accessScope == null) {
            throw new AccessDeniedException("Unsupported or unauthorized language context");
        }

        // The security filter has already authorized the language endpoint and authenticated an active principal.
        // Independently require the target list permission before resolving or disclosing its fields.
        var token = authentication.getToken();
        UUID actor = UUID.fromString(Objects.requireNonNull(token.getClaimAsString("user_id")));
        String username = token.getClaimAsString("principal_username");
        var decision = this.authorization.authorize(
            new AuthorizationPrincipal(actor, username == null ? authentication.getName() : username),
            new AuthorizationRequest("GET", route, Map.of()).in(accessScope)
        );
        AuthorizationEvidence evidence = decision.context().evidence();
        if (!decision.granted() || evidence == null) {
            throw new AccessDeniedException("Unsupported or unauthorized language context");
        }
        return this.contexts.resolveOperation(context, evidence.fields());
    }

    @Schema(name = "LanguageAnalysisRequest")
    record AnalysisRequest(@NotBlank @Size(max = 100) String context, @NotNull @Size(max = 16000) String source) {}
}
