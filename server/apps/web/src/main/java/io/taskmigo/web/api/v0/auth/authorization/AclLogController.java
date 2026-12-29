package io.taskmigo.web.api.v0.auth.authorization;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.taskmigo.authorization.log.AclLogDetail;
import io.taskmigo.authorization.log.AclLogEntryInfo;
import io.taskmigo.authorization.log.AclLogStatement;
import io.taskmigo.authorization.log.ObjectState;
import io.taskmigo.authorization.log.RecordedRequest;
import io.taskmigo.authorization.log.application.api.AclLogService;
import io.taskmigo.authorization.request.StatementSource;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.ui.application.api.UiResourceCatalog;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.query.ListQuerySpec;
import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.query.QueryOperation;
import io.taskmigo.web.api.support.objectauthorization.ObjectAuthorizationResolver;
import io.taskmigo.web.api.support.objectauthorization.ResolvedObjectAuthorization;
import io.taskmigo.web.api.support.query.ListQueryOptions;
import io.taskmigo.web.api.support.query.ListQueryOptionsCompiler;
import io.taskmigo.web.api.support.query.ListQueryResolver;
import io.taskmigo.web.api.v0.support.pagination.OffsetPageRequest;
import io.taskmigo.web.api.v0.support.response.ApiResponse;
import io.taskmigo.web.api.v0.support.response.ApiResponseFactory;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiCommonErrors;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiNotFound;
import jakarta.validation.Valid;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/// Shows why requests were allowed or refused.
///
/// The answers reveal the access and requests of every User, so managed Statements keep these routes from
/// Administrator.
@RestController
@RequestMapping(path = "/acl-logs", version = "0", produces = MediaType.APPLICATION_JSON_VALUE)
@OpenApiCommonErrors
@Tag(name = "ACL log")
class AclLogController {

    private static final String READ = "access-control.acl-logs.read";
    private static final String STATEMENTS = "access-control.acl-logs.statements";

    private final AclLogService log;
    private final ListQueryResolver queryResolver;
    private final ListQueryOptionsCompiler queryCompiler;
    private final ObjectAuthorizationResolver objectAuthorization;
    private final StatementApplicability applicability;
    private final ApiResponseFactory responses;
    private final UiResourceCatalog parts;

    AclLogController(
        AclLogService log,
        ListQueryResolver queryResolver,
        ListQueryOptionsCompiler queryCompiler,
        ObjectAuthorizationResolver objectAuthorization,
        StatementApplicability applicability,
        ApiResponseFactory responses,
        UiResourceCatalog parts
    ) {
        this.log = log;
        this.queryResolver = queryResolver;
        this.queryCompiler = queryCompiler;
        this.objectAuthorization = objectAuthorization;
        this.applicability = applicability;
        this.responses = responses;
        this.parts = parts;
    }

    @GetMapping
    @QueryOperation("access-control.acl-logs.list")
    @Operation(
        summary = "List requests that Access Control decided",
        description = "The newest request comes first unless sortBy is given.",
        operationId = "listAclLogs"
    )
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<List<Entry>, ApiResponse.OffsetMeta>> list(
        @ParameterObject @Valid OffsetPageRequest pagination,
        @ParameterObject @Valid ListQueryOptions query
    ) {
        ListQuerySpec<AclLogEntryInfo> filter = this.queryResolver.resolve(query);
        ResolvedObjectAuthorization<AclLogEntryInfo> authorization = this.objectAuthorization.resolve();
        OffsetPage<AclLogEntryInfo> page = this.log.list(
            pagination.getPage(),
            pagination.getPageSize(),
            filter,
            authorization.predicate()
        );
        return this.responses.ok(
            page.items().stream().map(Entry::from).toList(),
            new ApiResponse.OffsetPagination(pagination, page),
            "resource.acl-log.listed",
            "ACL log listed"
        );
    }

    @GetMapping("/{requestId}")
    @QueryOperation(READ)
    @Operation(summary = "Explain the access decision of one request", operationId = "readAclLog")
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Detail, ApiResponse.BasicMeta>> read(@PathVariable UUID requestId) {
        ResolvedObjectAuthorization<AclLogEntryInfo> authorization = this.objectAuthorization.resolve();
        return this.responses.ok(
            Detail.from(this.log.read(requestId, authorization.predicate())),
            "resource.acl-log.read",
            "ACL log entry read"
        );
    }

    @GetMapping("/{requestId}/statements")
    @QueryOperation(READ)
    @Operation(
        summary = "List the Statements that the actor held during one request",
        description = "Statements that decided come first unless sortBy is given.",
        operationId = "listAclLogStatements"
    )
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<List<Statement>, ApiResponse.OffsetMeta>> statements(
        @PathVariable UUID requestId,
        @RequestParam boolean tookPart,
        @ParameterObject @Valid OffsetPageRequest pagination,
        @ParameterObject @Valid ListQueryOptions query
    ) {
        // The reader is authorized for the request; the query is about its Statements.
        ListQuerySpec<AclLogStatement> filter = this.queryCompiler.compile(
            STATEMENTS,
            query,
            QueryFieldContext.empty()
        );
        ResolvedObjectAuthorization<AclLogEntryInfo> authorization = this.objectAuthorization.resolve();
        OffsetPage<AclLogStatement> page = this.log.statements(
            requestId,
            authorization.predicate(),
            tookPart,
            pagination.getPage(),
            pagination.getPageSize(),
            filter
        );
        Map<UUID, UUID> organizationIds = this.applicability.organizationIds(
            page.items().stream().map(AclLogStatement::statement).toList()
        );
        return this.responses.ok(
            page
                .items()
                .stream()
                .map(statement -> Statement.from(statement, organizationIds, this.parts))
                .toList(),
            new ApiResponse.OffsetPagination(pagination, page),
            "resource.acl-log.statement.listed",
            "ACL log Statements listed"
        );
    }

    /// @param id the Request ID
    /// @param actorUsername null once the User was deleted for good, like {@code actorName}
    /// @param accessScope where the request was decided
    /// @param decidedIn the last stage that was reached: calling the API, access to the object, or the access it gives
    @Schema(name = "AclLogEntry")
    record Entry(
        UUID id,
        Instant occurredAt,
        UUID actorId,
        @Nullable String actorUsername,
        @Nullable String actorName,
        AccessScopeReference accessScope,
        String method,
        String path,
        int status,
        boolean allowed,
        Scope decidedIn
    ) {
        static Entry from(AclLogEntryInfo entry) {
            return new Entry(
                entry.id(),
                entry.occurredAt(),
                entry.actorId(),
                entry.actorUsername(),
                entry.actorName(),
                AccessScopeReference.from(entry.accessScope()),
                entry.method(),
                entry.path(),
                entry.status(),
                entry.allowed(),
                entry.decidedIn()
            );
        }
    }

    @Schema(name = "AclLogDetail")
    record Detail(
        Entry entry,
        List<StatementPlaygroundController.Grant> roles,
        List<StatementPlaygroundController.Grant> groups,
        ObjectReading object,
        Input input,
        StatementCounts statements
    ) {
        static Detail from(AclLogDetail detail) {
            AclLogDetail.ObjectReading object = detail.object();
            AclLogDetail.Input input = detail.input();
            AclLogDetail.StatementCounts counts = detail.statements();
            return new Detail(
                Entry.from(detail.entry()),
                grants(detail.roles()),
                grants(detail.groups()),
                new ObjectReading(object.state(), object.id(), object.values()),
                new Input(
                    input.url(),
                    headers(input.requestHeaders()),
                    input.cookies(),
                    input.body(),
                    headers(input.responseHeaders())
                ),
                new StatementCounts(counts.tookPart(), counts.didNotTakePart(), counts.deciding())
            );
        }

        private static List<StatementPlaygroundController.Grant> grants(List<StatementSource.Grant> grants) {
            return grants
                .stream()
                .map(grant -> new StatementPlaygroundController.Grant(grant.id(), grant.name()))
                .toList();
        }

        private static List<Header> headers(List<RecordedRequest.Header> headers) {
            return headers
                .stream()
                .map(header -> new Header(header.name(), header.value()))
                .toList();
        }
    }

    /// @param values the attributes that a Statement compared
    @Schema(name = "AclLogObject")
    record ObjectReading(ObjectState state, @Nullable UUID id, Map<String, @Nullable Object> values) {}

    @Schema(name = "AclLogInput")
    record Input(
        String url,
        List<Header> requestHeaders,
        @Nullable String cookies,
        @Nullable Object body,
        List<Header> responseHeaders
    ) {}

    @Schema(name = "AclLogHeader")
    record Header(String name, String value) {}

    /// @param deciding how many Statements decided the final stage; none when it was refused because no Allow matched
    @Schema(name = "AclLogStatementCounts")
    record StatementCounts(int tookPart, int didNotTakePart, int deciding) {}

    /// @param id identifies the content that the Statement had at the time of the request
    /// @param accessScope the access scope that owned the Statement
    /// @param decides whether the Statement decided its stage: calling the API, access to the object, or the access that
    ///     the request gives
    @Schema(name = "AclLogStatement")
    record Statement(
        UUID id,
        StatementController.Response statement,
        AccessScopeReference accessScope,
        AclLogStatement.Result result,
        boolean decides,
        boolean comparesAbsent,
        @Nullable String error,
        List<StatementPlaygroundController.Source> sources
    ) {
        static Statement from(AclLogStatement statement, Map<UUID, UUID> organizationIds, UiResourceCatalog parts) {
            return new Statement(
                statement.version(),
                StatementController.Response.from(statement.statement(), organizationIds, parts),
                AccessScopeReference.from(statement.statement().accessScope()),
                statement.result(),
                statement.decides(),
                statement.comparesAbsent(),
                statement.error(),
                statement.sources().stream().map(StatementPlaygroundController.Source::from).toList()
            );
        }
    }
}
