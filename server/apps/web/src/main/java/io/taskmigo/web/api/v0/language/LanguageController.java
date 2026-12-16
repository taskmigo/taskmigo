package io.taskmigo.web.api.v0.language;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.AuthorizationRequest;
import io.taskmigo.authorization.request.application.api.RequestAuthorization;
import io.taskmigo.query.FilterAnalysis;
import io.taskmigo.query.FilterByCompiler;
import io.taskmigo.query.FilterByException;
import io.taskmigo.web.api.support.query.QueryRequestContextResolver;
import io.taskmigo.web.api.v0.support.response.ApiResponse;
import io.taskmigo.web.api.v0.support.response.ApiResponseFactory;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiCommonErrors;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiUnsupportedMediaType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/// Supplies editor assistance for explicitly supported list operations, never resource rows or policy state.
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
        "/api/v0/statements"
    );

    private final QueryRequestContextResolver contexts;
    private final FilterByCompiler filters;
    private final RequestAuthorization authorization;
    private final ApiResponseFactory responses;

    LanguageController(
        QueryRequestContextResolver contexts,
        FilterByCompiler filters,
        RequestAuthorization authorization,
        ApiResponseFactory responses
    ) {
        this.contexts = contexts;
        this.filters = filters;
        this.authorization = authorization;
        this.responses = responses;
    }

    @PostMapping(value = "/language/analyze", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Analyze an expression against an authorized list Query Schema")
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<FilterAnalysis, ApiResponse.BasicMeta>> analyze(
        @Valid @RequestBody AnalysisRequest request,
        JwtAuthenticationToken authentication
    ) {
        String route = QUERY_ROUTES.get(request.context());
        if (route == null) {
            throw new AccessDeniedException("Unsupported or unauthorized language context");
        }

        // The security filter has already authorized this POST and authenticated an active principal.
        // Independently require the target list permission before resolving or disclosing its fields.
        var token = authentication.getToken();
        UUID actor = UUID.fromString(Objects.requireNonNull(token.getClaimAsString("user_id")));
        String username = token.getClaimAsString("principal_username");
        var decision = this.authorization.authorize(
            new AuthorizationPrincipal(actor, username == null ? authentication.getName() : username),
            new AuthorizationRequest("GET", route, Map.of())
        );
        if (!decision.granted()) {
            throw new AccessDeniedException("Unsupported or unauthorized language context");
        }
        if (request.cursor() > request.source().length()) {
            throw new FilterByException("Cursor is outside the expression");
        }

        var context = this.contexts.resolveOperation(request.context());
        return this.responses.ok(
            this.filters.analyze(context.schema(), context.queryContext(), request.source(), request.cursor()),
            "language.analyzed",
            "Expression analyzed"
        );
    }

    @Schema(name = "LanguageAnalysisRequest")
    record AnalysisRequest(
        @NotBlank @Size(max = 100) String context,
        @NotNull @Size(max = 16000) String source,
        @Min(0) @Max(16000) int cursor
    ) {}
}
