package io.taskmigo.web.api.v0.auth.authorization;

import com.fasterxml.jackson.annotation.JsonIgnore;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.object.AccessScopeFields;
import io.taskmigo.authorization.request.AssumedAccess;
import io.taskmigo.authorization.request.AuthorizationContext;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.AuthorizationRequest;
import io.taskmigo.authorization.request.RequestBodyReader;
import io.taskmigo.authorization.request.StatementSource;
import io.taskmigo.authorization.request.UnreadableBodyException;
import io.taskmigo.authorization.request.application.api.AccessibleScopes;
import io.taskmigo.authorization.request.application.api.StatementPlayground;
import io.taskmigo.authorization.role.RoleInfo;
import io.taskmigo.authorization.role.application.api.RoleAuthorizationService;
import io.taskmigo.authorization.role.application.api.RoleService;
import io.taskmigo.authorization.statement.Applicability;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementDefinition;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.authorization.ui.UiResource;
import io.taskmigo.authorization.ui.application.api.UiResourceCatalog;
import io.taskmigo.identity.group.GroupInfo;
import io.taskmigo.identity.group.application.api.GroupService;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.identity.user.UserStatus;
import io.taskmigo.identity.user.application.api.UserService;
import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.query.QueryFieldDescriptor;
import io.taskmigo.query.QueryOperator;
import io.taskmigo.web.api.support.OrganizationPages;
import io.taskmigo.web.api.support.SelfServiceRoutes;
import io.taskmigo.web.api.support.query.QueryRequestContextResolver;
import io.taskmigo.web.api.support.query.ResolvedQueryRequestContext;
import io.taskmigo.web.api.v0.support.audit.RequestAuditContexts;
import io.taskmigo.web.api.v0.support.response.ApiResponse;
import io.taskmigo.web.api.v0.support.response.ApiResponseFactory;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiCommonErrors;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiConflict;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiUnsupportedMediaType;
import io.taskmigo.web.security.accessscope.AccessScopeSelection;
import io.taskmigo.web.security.accessscope.ScopeSupport;
import io.taskmigo.web.security.accessscope.SelectedAccessScope;
import io.taskmigo.web.security.objectauthorization.ApiRoute;
import io.taskmigo.web.security.objectauthorization.ApiRouteCatalog;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.net.URI;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/// Lets System Operator test a draft Statement against hypothetical requests before creating it.
///
/// Its answers reveal every Statement of any User and where each one comes from, so managed Statements keep these routes
/// from Administrator.
@RestController
@RequestMapping(path = "/statement-playground", version = "0", produces = MediaType.APPLICATION_JSON_VALUE)
@OpenApiCommonErrors
@Tag(name = "Statement playground")
class StatementPlaygroundController {

    private final StatementPlayground playground;
    private final RoleAuthorizationService roles;
    private final RoleService roleCatalog;
    private final GroupService groups;
    private final UserService users;
    private final ApiRouteCatalog routes;
    private final QueryRequestContextResolver contexts;
    private final AccessScopeSelection scopes;
    private final AccessScopeFields fields;
    private final StatementApplicability applicability;
    private final ApiResponseFactory responses;
    private final UiResourceCatalog parts;
    private final AccessibleScopes accessible;

    StatementPlaygroundController(
        StatementPlayground playground,
        RoleAuthorizationService roles,
        RoleService roleCatalog,
        GroupService groups,
        UserService users,
        ApiRouteCatalog routes,
        QueryRequestContextResolver contexts,
        AccessScopeSelection scopes,
        AccessScopeFields fields,
        StatementApplicability applicability,
        ApiResponseFactory responses,
        UiResourceCatalog parts,
        AccessibleScopes accessible
    ) {
        this.playground = playground;
        this.roles = roles;
        this.roleCatalog = roleCatalog;
        this.groups = groups;
        this.users = users;
        this.routes = routes;
        this.contexts = contexts;
        this.scopes = scopes;
        this.fields = fields;
        this.applicability = applicability;
        this.responses = responses;
        this.parts = parts;
        this.accessible = accessible;
    }

    @GetMapping("/operations")
    @Operation(
        summary = "List the operations and object attributes that Statements can govern",
        description = "Lists the custom Fields only of a selected Organization, because each one has its own.",
        operationId = "listPlaygroundOperations"
    )
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Operations, ApiResponse.BasicMeta>> operations(
        @SelectedAccessScope AccessScope accessScope
    ) {
        QueryFieldContext fields = this.fields.in(accessScope);
        List<GovernedOperation> operations = this.routes
            .routes()
            .stream()
            .filter(route -> !SelfServiceRoutes.contains(route.path()))
            .map(route ->
                new GovernedOperation(
                    route.method(),
                    route.path(),
                    OrganizationSelection.of(route.scopes()),
                    this.attributes(route, fields)
                )
            )
            .toList();
        return this.responses.ok(
            new Operations(operations),
            "resource.statement-playground.operations.listed",
            "Governed operations listed"
        );
    }

    @PostMapping(value = "/runs", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(
        summary = "Evaluate hypothetical requests with and without a draft Statement",
        description = "Reports the decision of every request and the Statements that made it. Nothing is stored.",
        operationId = "runStatementPlayground"
    )
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<RunResponse, ApiResponse.BasicMeta>> run(@Valid @RequestBody RunRequest request) {
        List<Prepared> prepared = this.prepare(request.inputs());
        StatementPlayground.Run run = this.playground.run(
            request.draft() == null ? null : this.draft(request.draft()),
            prepared.stream().map(Prepared::request).filter(Objects::nonNull).toList()
        );
        List<InputResult> results = new ArrayList<>();
        int evaluated = 0;
        for (Prepared input : prepared) {
            if (input.request() == null) {
                results.add(InputResult.invalid(input.problem()));
            } else {
                results.add(InputResult.from(run.results().get(evaluated), input.request()));
                evaluated++;
            }
        }
        return this.responses.ok(
            new RunResponse(run.draftError(), this.statements(run.statements()), results),
            "resource.statement-playground.ran",
            "Statement playground ran"
        );
    }

    @PostMapping(value = "/statements", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(
        summary = "Create a Statement and add it to Roles",
        description = "Roles keep the Statements they already have. Nothing is stored when any part fails.",
        operationId = "createStatementFromPlayground"
    )
    @OpenApiConflict
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.CREATED)
    ResponseEntity<ApiResponse<Map<String, UUID>, ApiResponse.BasicMeta>> create(
        @Valid @RequestBody CreateRequest request,
        JwtAuthenticationToken authentication,
        HttpServletRequest httpRequest,
        AuthorizationContext context
    ) {
        Draft draft = request.statement();
        UUID id = AuditContexts.call(RequestAuditContexts.of(authentication, httpRequest), () ->
            this.roles.createStatement(
                AccessScope.INSTANCE,
                new StatementDefinition(
                    request.code(),
                    request.description(),
                    Effect.from(draft.effect()),
                    Scope.from(draft.scope()),
                    draft.method(),
                    draft.path(),
                    draft.policy(),
                    this.applicability.read(draft.appliesTo(), AccessScope.INSTANCE),
                    draft.resource()
                ),
                draft.roles(),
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

    private StatementPlayground.Draft draft(Draft draft) {
        Applicability chosen = this.applicability.read(draft.appliesTo(), AccessScope.INSTANCE);
        return new StatementPlayground.Draft(
            Effect.from(draft.effect()),
            Scope.from(draft.scope()),
            draft.method(),
            draft.path(),
            draft.policy(),
            chosen == null ? Applicability.exact(AccessScope.INSTANCE) : chosen,
            draft.roles(),
            draft.resource()
        );
    }

    private List<StatementController.Response> statements(List<StatementInfo> statements) {
        Map<UUID, UUID> organizationIds = this.applicability.organizationIds(statements);
        return statements
            .stream()
            .map(statement -> StatementController.Response.from(statement, organizationIds, this.parts))
            .toList();
    }

    private List<Attribute> attributes(ApiRoute route, QueryFieldContext fields) {
        if (route.operation() == null) {
            return List.of();
        }
        return this.contexts
            .resolveOperation(route.operation(), fields)
            .schema()
            .fields(fields)
            .stream()
            .map(Attribute::from)
            .sorted(Comparator.comparing(Attribute::path))
            .toList();
    }

    /// Reads what the inputs have in common only once.
    private List<Prepared> prepare(List<Input> inputs) {
        Map<String, Optional<UserInfo>> stored = new HashMap<>();
        Map<AccessScope, QueryFieldContext> fields = new HashMap<>();
        return inputs
            .stream()
            .map(input ->
                this.prepare(
                    input,
                    reference -> stored.computeIfAbsent(reference, this::user),
                    accessScope -> fields.computeIfAbsent(accessScope, this.fields::in)
                )
            )
            .toList();
    }

    private Prepared prepare(
        Input input,
        Function<String, Optional<UserInfo>> stored,
        Function<AccessScope, QueryFieldContext> fields
    ) {
        String resourceId = input.resource();
        ApiRoute route =
            resourceId != null ? null : this.routes.find(input.requiredMethod(), input.requiredPath()).orElse(null);
        // An operation that does not exist is reported after everything about the user, and has no access scope.
        AccessScope accessScope = this.accessScope(input, route);
        AuthorizationPrincipal principal;
        AssumedAccess assumed = null;
        AssumedUser madeUp = input.assumed();
        if (madeUp == null) {
            UserInfo user = stored.apply(input.user()).orElse(null);
            if (user == null) {
                return Prepared.invalid(InputProblem.of(InputProblem.Code.USER_NOT_FOUND));
            }
            if (user.status() != UserStatus.ACTIVE) {
                return Prepared.invalid(InputProblem.of(InputProblem.Code.USER_NOT_ACTIVE));
            }
            principal = new AuthorizationPrincipal(user.id(), user.username());
        } else {
            AccessScope owner = accessScope == null ? AccessScope.INSTANCE : accessScope;
            Map<String, UUID> roleIds = ids(
                this.roleCatalog.rolesByCodes(owner, madeUp.roles()),
                RoleInfo::code,
                RoleInfo::id
            );
            Map<String, UUID> groupIds = ids(
                this.groups.groupsByCodes(owner, madeUp.groups()),
                GroupInfo::code,
                GroupInfo::id
            );
            InputProblem unknown = unknown(madeUp.roles(), roleIds, InputProblem.Code.ROLE_NOT_FOUND)
                .or(() -> unknown(madeUp.groups(), groupIds, InputProblem.Code.GROUP_NOT_FOUND))
                .orElse(null);
            if (unknown != null) {
                return Prepared.invalid(unknown);
            }
            principal = new AuthorizationPrincipal(madeUp.id(), input.user());
            assumed = new AssumedAccess(Set.copyOf(roleIds.values()), Set.copyOf(groupIds.values()));
        }
        if (resourceId != null) {
            return this.part(principal, assumed, accessScope, resourceId);
        }
        if (route == null) {
            return Prepared.invalid(InputProblem.of(InputProblem.Code.OPERATION_NOT_FOUND));
        }
        if (SelfServiceRoutes.contains(route.path())) {
            return Prepared.invalid(InputProblem.of(InputProblem.Code.OPERATION_NOT_GOVERNED));
        }
        if (accessScope == null) {
            return Prepared.invalid(InputProblem.of(InputProblem.Code.ACCESS_SCOPE_REFUSED));
        }
        StatementPlayground.Resource resource = null;
        if (input.object() != null) {
            if (route.operation() == null) {
                return Prepared.invalid(InputProblem.of(InputProblem.Code.OBJECT_NOT_SUPPORTED));
            }
            ResolvedQueryRequestContext context = this.contexts.resolveOperation(
                route.operation(),
                fields.apply(accessScope)
            );
            resource = new StatementPlayground.Resource(context.schema(), context.queryContext(), input.object());
        }
        return new Prepared(
            new StatementPlayground.Request(
                principal,
                assumed,
                new AuthorizationRequest(
                    accessScope,
                    input.requiredMethod(),
                    input.requiredPath(),
                    this.routes.variables(input.requiredMethod(), input.requiredPath()),
                    body(input.body(), route.bodyLists())
                ),
                resource
            ),
            null
        );
    }

    /// Asks about a part of the user interface where the screens of the user would ask.
    private Prepared part(
        AuthorizationPrincipal principal,
        @Nullable AssumedAccess assumed,
        @Nullable AccessScope accessScope,
        String resourceId
    ) {
        if (accessScope == null) {
            return Prepared.invalid(InputProblem.of(InputProblem.Code.ACCESS_SCOPE_REFUSED));
        }
        UiResource part = this.parts
            .resources(accessScope)
            .stream()
            .filter(each -> each.id().equals(resourceId))
            .findFirst()
            .orElse(null);
        if (part == null) {
            return Prepared.invalid(InputProblem.of(InputProblem.Code.RESOURCE_NOT_FOUND));
        }
        // The screens of a stored user learn nothing of an Organization that the user cannot open, and name its Fields
        // only to users who may read them. A made-up user is taken to open it.
        boolean refused =
            assumed == null &&
            !accessScope.isInstance() &&
            this.accessible
                .among(
                    List.of(accessScope),
                    principal,
                    this.parts.isFamilyMember(resourceId) ? OrganizationPages.WITH_FIELDS : OrganizationPages.ANY
                )
                .isEmpty();
        if (refused) {
            return Prepared.invalid(InputProblem.of(InputProblem.Code.ACCESS_SCOPE_REFUSED));
        }
        return new Prepared(StatementPlayground.Request.ofPart(principal, assumed, accessScope, part), null);
    }

    /// Finds where the input is decided, or null when a real request would be refused for its selection. A part of the
    /// user interface, and an operation that does not exist, have no operation to choose with.
    private @Nullable AccessScope accessScope(Input input, @Nullable ApiRoute route) {
        if (route == null && input.resource() == null) {
            return AccessScope.INSTANCE;
        }
        return this.scopes
            .resolve(
                input.organizationId() == null ? null : input.organizationId().toString(),
                input.projectId() == null ? null : input.projectId().toString(),
                route == null ? ScopeSupport.OPTIONAL_READING : route.scopes(),
                route == null ? "GET" : input.requiredMethod()
            )
            .orElse(null);
    }

    /// Reads the lists of a hypothetical body with the rules for a real one.
    private static RequestBodyReader body(@Nullable Map<String, @Nullable Object> content, Set<String> accepted) {
        return field -> {
            if (!accepted.contains(field)) {
                throw new UnreadableBodyException();
            }
            Object value = content == null ? null : content.get(field);
            if (value == null) {
                return null;
            }
            if (!(value instanceof List<?> elements) || !elements.stream().allMatch(String.class::isInstance)) {
                throw new UnreadableBodyException();
            }
            return elements.stream().map(String::valueOf).toList();
        };
    }

    private static <T> Map<String, UUID> ids(List<T> items, Function<T, String> code, Function<T, UUID> id) {
        return items.stream().collect(Collectors.toMap(code, id));
    }

    private static Optional<InputProblem> unknown(List<String> codes, Map<String, UUID> known, InputProblem.Code code) {
        return codes
            .stream()
            .filter(each -> !known.containsKey(each))
            .findFirst()
            .map(each -> new InputProblem(code, each, null));
    }

    /// Accepts a username or a User id, because Statements compare ids while people know usernames.
    private Optional<UserInfo> user(String reference) {
        return this.users.findByUsername(reference).or(() -> {
            try {
                return this.users.find(UUID.fromString(reference));
            } catch (IllegalArgumentException _) {
                return Optional.empty();
            }
        });
    }

    private record Prepared(StatementPlayground.@Nullable Request request, @Nullable InputProblem problem) {
        static Prepared invalid(InputProblem problem) {
            return new Prepared(null, problem);
        }
    }

    @Schema(name = "PlaygroundOperations")
    record Operations(List<GovernedOperation> operations) {}

    @Schema(name = "PlaygroundOperation")
    record GovernedOperation(
        String method,
        String path,
        @Schema(description = "Whether a request can or must name the Organization that decides about it")
        OrganizationSelection organization,
        List<Attribute> attributes
    ) {}

    /// Whether a request can name an Organization.
    enum OrganizationSelection {
        /// It is always decided in the Instance.
        NONE,
        /// Without an Organization, it is decided in the Instance.
        OPTIONAL,
        REQUIRED,
        /// Without an Organization, it is decided in the default one.
        DEFAULT;

        static OrganizationSelection of(ScopeSupport support) {
            return switch (support) {
                case NONE -> NONE;
                case OPTIONAL, OPTIONAL_READING -> OPTIONAL;
                case REQUIRED -> REQUIRED;
                case WORK -> DEFAULT;
            };
        }
    }

    /// Describes one attribute of {@code object}.
    ///
    /// @param values the fixed values of a built-in enumeration; empty for custom Fields, whose options depend on the
    ///     Ticket Template
    @Schema(name = "PlaygroundAttribute")
    record Attribute(String path, String valueType, boolean nullable, List<String> operators, List<String> values) {
        static Attribute from(QueryFieldDescriptor field) {
            Object[] constants = field.type().rawType().getEnumConstants();
            return new Attribute(
                field.path().text(),
                field.valueType(),
                field.nullable(),
                field.operators().stream().sorted().map(QueryOperator::name).toList(),
                constants == null ? List.of() : Arrays.stream(constants).map(Object::toString).toList()
            );
        }
    }

    @Schema(name = "RunStatementPlaygroundRequest")
    record RunRequest(
        @Valid @Nullable Draft draft,
        @NotNull @Size(min = 1, max = 50) List<@Valid @NotNull Input> inputs
    ) {}

    @Schema(name = "PlaygroundDraft")
    record Draft(
        @NotNull @Pattern(regexp = "allow|deny", message = "must be exactly allow or deny") String effect,
        @NotNull
        @Pattern(
            regexp = "request|object|ui",
            message = "must be exactly request, object or ui, because only a real change of access is judged for delegation"
        )
        String scope,
        @Size(max = 20) @Nullable String method,
        @Size(max = 2000) @Nullable String path,
        @Size(max = 255) @Nullable String resource,
        @NotNull @Size(max = 16_000) String policy,
        @Size(max = 100) @Nullable Set<@NotNull UUID> roleIds,
        @Valid @Nullable AppliesToRequest appliesTo
    ) {
        @JsonIgnore
        @AssertTrue(message = "a ui draft has a resource, and every other draft has a method and a path")
        boolean isTargeted() {
            return "ui".equals(this.scope)
                ? this.resource != null && this.method == null && this.path == null
                : this.resource == null && this.method != null && this.path != null;
        }

        Set<UUID> roles() {
            return this.roleIds == null ? Set.of() : this.roleIds;
        }
    }

    /// An input asks either for an operation or for a part of the user interface.
    ///
    /// @param user the username, or the id of a stored User
    /// @param assumed makes the user a made-up one with this access instead of a stored User
    /// @param body what the request sends, for conditions that read {@code request.body}
    /// @param organizationId the Organization in which the request is decided, instead of the Instance
    /// @param projectId the Project of that Organization in which the request is decided
    @Schema(name = "PlaygroundInput")
    record Input(
        @NotBlank @Size(max = 200) String user,
        @Valid @Nullable AssumedUser assumed,
        @Pattern(regexp = "GET|POST|PUT|PATCH|DELETE") @Nullable String method,
        @Pattern(regexp = "/[^?#\\s]*", message = "must be a path without a query")
        @Size(max = 2000)
        @Nullable
        String path,
        @Size(min = 1, max = 255) @Nullable String resource,
        @Nullable Map<String, @Nullable Object> body,
        @Nullable Map<String, @Nullable Object> object,
        @Nullable UUID organizationId,
        @Nullable UUID projectId
    ) {
        @JsonIgnore
        @AssertTrue(message = "an input has either a method and a path, or a resource alone")
        boolean isTargeted() {
            return this.resource == null
                ? this.method != null && this.path != null
                : this.method == null && this.path == null && this.body == null && this.object == null;
        }

        String requiredMethod() {
            return Objects.requireNonNull(this.method);
        }

        String requiredPath() {
            return Objects.requireNonNull(this.path);
        }
    }

    /// @param id what conditions read as {@code principal.id}
    /// @param roles codes of the Roles the user holds directly
    /// @param groups codes of the Groups the user belongs to
    @Schema(name = "PlaygroundAssumedUser")
    record AssumedUser(
        @NotNull UUID id,
        @NotNull @Size(max = 100) List<@NotBlank String> roles,
        @NotNull @Size(max = 100) List<@NotBlank String> groups
    ) {}

    @Schema(name = "CreateStatementFromPlaygroundRequest")
    record CreateRequest(@NotBlank String code, @Nullable String description, @Valid @NotNull Draft statement) {}

    /// @param draftError why the draft cannot be created; results then cover only the current Statements
    @Schema(name = "StatementPlaygroundRun")
    record RunResponse(
        @Nullable String draftError,
        List<StatementController.Response> statements,
        List<InputResult> results
    ) {}

    /// @param principal who the conditions saw, or null when the input could not be evaluated
    /// @param objectEvaluated whether the decision covers the object, not only the permission to call the operation
    @Schema(name = "PlaygroundResult")
    record InputResult(
        List<InputProblem> problems,
        @Nullable Principal principal,
        @Nullable Decision current,
        @Nullable Decision withDraft,
        StatementPlayground.@Nullable DraftReach draftReach,
        boolean objectEvaluated,
        List<StatementResult> statements
    ) {
        static InputResult invalid(@Nullable InputProblem problem) {
            return new InputResult(List.of(Objects.requireNonNull(problem)), null, null, null, null, false, List.of());
        }

        static InputResult from(StatementPlayground.Result result, StatementPlayground.Request request) {
            return new InputResult(
                result.problems().stream().map(InputProblem::from).toList(),
                new Principal(request.principal().id(), request.principal().username()),
                Decision.from(result.current()),
                Decision.from(result.withDraft()),
                result.draftReach(),
                request.resource() != null,
                result.statements().stream().map(StatementResult::from).toList()
            );
        }
    }

    @Schema(name = "PlaygroundPrincipal")
    record Principal(UUID id, String username) {}

    @Schema(name = "PlaygroundDecision")
    record Decision(boolean allowed, Scope decidedIn) {
        static @Nullable Decision from(StatementPlayground.@Nullable Decision decision) {
            return decision == null ? null : new Decision(decision.allowed(), decision.decidedIn());
        }
    }

    /// @param attribute the attribute of {@code object}, or the code of the Role or Group, that the problem is about
    /// @param expected the value type the attribute must have
    @Schema(name = "PlaygroundProblem")
    record InputProblem(Code code, @Nullable String attribute, @Nullable String expected) {
        static InputProblem of(Code code) {
            return new InputProblem(code, null, null);
        }

        static InputProblem from(StatementPlayground.AttributeProblem problem) {
            Code code = switch (problem.kind()) {
                case UNKNOWN -> Code.ATTRIBUTE_UNKNOWN;
                case TYPE -> Code.ATTRIBUTE_TYPE;
                case REQUIRED -> Code.ATTRIBUTE_REQUIRED;
            };
            return new InputProblem(code, problem.path(), problem.expected());
        }

        @Schema(name = "PlaygroundProblemCode")
        enum Code {
            USER_NOT_FOUND,
            USER_NOT_ACTIVE,
            ROLE_NOT_FOUND,
            GROUP_NOT_FOUND,
            OPERATION_NOT_FOUND,
            /// No part of the user interface with this name is decided in the access scope of the input.
            RESOURCE_NOT_FOUND,
            OPERATION_NOT_GOVERNED,
            /// The operation cannot be decided in the named Organization or Project.
            ACCESS_SCOPE_REFUSED,
            OBJECT_NOT_SUPPORTED,
            ATTRIBUTE_UNKNOWN,
            ATTRIBUTE_TYPE,
            ATTRIBUTE_REQUIRED,
        }
    }

    /// @param statementId the stored Statement, or absent for the draft
    @Schema(name = "PlaygroundStatementResult")
    record StatementResult(
        @Nullable UUID statementId,
        StatementPlayground.Outcome outcome,
        boolean comparesAbsent,
        @Nullable String error,
        boolean decidesCurrent,
        boolean decidesWithDraft,
        List<Source> sources
    ) {
        static StatementResult from(StatementPlayground.Evaluation evaluation) {
            return new StatementResult(
                evaluation.statementId(),
                evaluation.outcome(),
                evaluation.comparesAbsent(),
                evaluation.error(),
                evaluation.decidesCurrent(),
                evaluation.decidesWithDraft(),
                evaluation.sources().stream().map(Source::from).toList()
            );
        }
    }

    @Schema(name = "StatementSource")
    record Source(@Nullable Grant role, @Nullable Grant inheritedBy, List<Grant> groups) {
        static Source from(StatementSource source) {
            return new Source(
                Grant.from(source.role()),
                Grant.from(source.inheritedBy()),
                source
                    .groups()
                    .stream()
                    .map(group -> new Grant(group.id(), group.name()))
                    .toList()
            );
        }
    }

    @Schema(name = "StatementGrant")
    record Grant(UUID id, String name) {
        static @Nullable Grant from(StatementSource.@Nullable Grant grant) {
            return grant == null ? null : new Grant(grant.id(), grant.name());
        }
    }
}
