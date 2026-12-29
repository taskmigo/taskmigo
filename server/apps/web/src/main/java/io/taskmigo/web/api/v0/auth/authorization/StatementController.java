package io.taskmigo.web.api.v0.auth.authorization;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonInclude;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.request.AuthorizationContext;
import io.taskmigo.authorization.role.application.api.RoleAuthorizationService;
import io.taskmigo.authorization.statement.ApiInfo;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementDefinition;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.authorization.statement.UiInfo;
import io.taskmigo.authorization.statement.application.api.StatementService;
import io.taskmigo.authorization.ui.UiResourcePattern;
import io.taskmigo.authorization.ui.application.api.UiResourceCatalog;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.query.ListQuerySpec;
import io.taskmigo.query.QueryOperation;
import io.taskmigo.web.api.support.objectauthorization.ObjectAuthorizationResolver;
import io.taskmigo.web.api.support.objectauthorization.ResolvedObjectAuthorization;
import io.taskmigo.web.api.support.query.ListQueryOptions;
import io.taskmigo.web.api.support.query.ListQueryResolver;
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
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.net.URI;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(version = "0", produces = MediaType.APPLICATION_JSON_VALUE)
@OpenApiCommonErrors
@Tag(name = "Statement")
class StatementController {

    private final StatementService statements;
    private final RoleAuthorizationService roleAuthorization;
    private final ListQueryResolver queryResolver;
    private final ObjectAuthorizationResolver objectAuthorization;
    private final StatementApplicability applicability;
    private final UiResourceCatalog parts;
    private final ApiResponseFactory responses;

    StatementController(
        StatementService statements,
        RoleAuthorizationService roleAuthorization,
        ListQueryResolver queryResolver,
        ObjectAuthorizationResolver objectAuthorization,
        StatementApplicability applicability,
        UiResourceCatalog parts,
        ApiResponseFactory responses
    ) {
        this.statements = statements;
        this.roleAuthorization = roleAuthorization;
        this.queryResolver = queryResolver;
        this.objectAuthorization = objectAuthorization;
        this.applicability = applicability;
        this.parts = parts;
        this.responses = responses;
    }

    @PostMapping(value = "/statements", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Create an authorization statement")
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
        ApiInfo api = request.target().api();
        UiInfo ui = request.target().ui();
        UUID id = AuditContexts.call(RequestAuditContexts.of(authentication, httpRequest), () ->
            // Through the Role use case, which locks the access scope as every other change of access does.
            this.roleAuthorization.createStatement(
                accessScope,
                new StatementDefinition(
                    request.code(),
                    request.description(),
                    Effect.from(request.effect()),
                    Scope.from(request.scope()),
                    api == null ? null : api.method(),
                    api == null ? null : api.path(),
                    request.policy(),
                    this.applicability.read(request.appliesTo(), accessScope),
                    ui == null ? null : ui.resource()
                ),
                List.of(),
                context.delegation()
            )
        );
        return this.responses.created(
            URI.create("/api/v0/statements/" + id),
            Map.of("id", id),
            "resource.statement.created",
            "Statement created"
        );
    }

    @DeleteMapping("/statements/{statementId}")
    @Operation(summary = "Delete an authorization statement")
    @OpenApiNotFound
    @OpenApiConflict
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Void, ApiResponse.BasicMeta>> delete(
        @PathVariable UUID statementId,
        JwtAuthenticationToken authentication,
        HttpServletRequest httpRequest,
        @SelectedAccessScope AccessScope accessScope,
        AuthorizationContext context
    ) {
        AuditContexts.run(RequestAuditContexts.of(authentication, httpRequest), () ->
            this.roleAuthorization.deleteStatement(accessScope, statementId, context.delegation())
        );
        return this.responses.ok("resource.statement.deleted", "Statement deleted");
    }

    @GetMapping("/statements")
    @QueryOperation("access-control.statements.list")
    @Operation(summary = "List authorization statements")
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<List<Response>, ApiResponse.OffsetMeta>> list(
        @ParameterObject @Valid OffsetPageRequest pagination,
        @ParameterObject @Valid ListQueryOptions query,
        @SelectedAccessScope AccessScope accessScope
    ) {
        ListQuerySpec<StatementInfo> filter = this.queryResolver.resolve(query);
        ResolvedObjectAuthorization<StatementInfo> authorization = this.objectAuthorization.resolve();
        OffsetPage<StatementInfo> page = this.statements.list(
            accessScope,
            pagination.getPage(),
            pagination.getPageSize(),
            filter,
            authorization.predicate()
        );
        Map<UUID, UUID> organizationIds = this.applicability.organizationIds(page.items());
        return this.responses.ok(
            page
                .items()
                .stream()
                .map(statement -> Response.from(statement, organizationIds, this.parts))
                .toList(),
            new ApiResponse.OffsetPagination(pagination, page),
            "resource.statement.listed",
            "Statements listed"
        );
    }

    @Schema(name = "StatementInfo")
    record Response(
        UUID id,
        String code,
        @Nullable String description,
        Effect effect,
        Scope scope,
        TargetResponse target,
        String policy,
        AppliesTo appliesTo
    ) {
        /// @param organizationIds the Organizations of the Projects in which Statements count
        static Response from(StatementInfo statement, Map<UUID, UUID> organizationIds, UiResourceCatalog parts) {
            ApiInfo api = statement.target().api();
            UiInfo ui = statement.target().ui();
            return new Response(
                statement.id(),
                statement.code(),
                statement.description(),
                statement.effect(),
                statement.scope(),
                new TargetResponse(
                    api == null ? null : new ApiResponseData(api.method(), api.path()),
                    ui == null ? null : new UiResponseData(ui.resource(), matches(parts, ui.resource(), statement))
                ),
                statement.policy(),
                AppliesTo.from(statement.applicability(), organizationIds)
            );
        }
    }

    /// Returns whether the target still names a part where the Statement applies.
    private static boolean matches(UiResourceCatalog parts, String resource, StatementInfo statement) {
        try {
            return parts.matchesAny(UiResourcePattern.parse(resource), statement.applicability());
        } catch (IllegalArgumentException _) {
            return false;
        }
    }

    /// Exactly one of the two is present.
    @JsonInclude(JsonInclude.Include.NON_NULL)
    record TargetResponse(@Nullable ApiResponseData api, @Nullable UiResponseData ui) {}

    record UiResponseData(
        String resource,
        @Schema(description = "False when the target names no part anymore, so the Statement has no effect")
        boolean matches
    ) {}

    record ApiResponseData(String method, String path) {}

    @Schema(name = "CreateStatementRequest")
    record Request(
        @NotBlank @Nullable String code,
        @Nullable String description,
        @NotBlank @Pattern(regexp = "allow|deny", message = "must be exactly allow or deny") String effect,
        @NotBlank
        @Pattern(regexp = "request|object|delegation|ui", message = "must be exactly request, object, delegation or ui")
        String scope,
        @Valid @NotNull Target target,
        @NotBlank String policy,
        @Valid @Nullable AppliesToRequest appliesTo
    ) {}

    /// A ui Statement has `ui`; every other one has `api`.
    record Target(@Nullable ApiInfo api, @Nullable UiInfo ui) {
        @JsonIgnore
        @AssertTrue(message = "target.api or target.ui is required")
        boolean isPresent() {
            return this.api != null || this.ui != null;
        }
    }
}
