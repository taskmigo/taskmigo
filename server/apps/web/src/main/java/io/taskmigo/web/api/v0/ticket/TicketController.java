package io.taskmigo.web.api.v0.ticket;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.taskmigo.audit.application.query.AuditQueryService;
import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.audit.model.AuditActor;
import io.taskmigo.audit.model.AuditChange;
import io.taskmigo.audit.model.AuditLog;
import io.taskmigo.audit.model.AuditOperation;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.query.ListQuerySpec;
import io.taskmigo.query.QueryOperation;
import io.taskmigo.ticket.application.api.TicketInfo;
import io.taskmigo.ticket.application.api.TicketPatch;
import io.taskmigo.ticket.application.api.TicketService;
import io.taskmigo.ticket.type.application.api.TicketTypeService;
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
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.net.URI;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(version = "0", produces = MediaType.APPLICATION_JSON_VALUE)
@OpenApiCommonErrors
@Tag(name = "Ticket")
class TicketController {

    private final TicketService tickets;
    private final TicketTypeService types;
    private final AuditQueryService audits;
    private final ListQueryResolver queryResolver;
    private final ObjectAuthorizationResolver objectAuthorization;
    private final ApiResponseFactory responses;

    TicketController(
        TicketService tickets,
        TicketTypeService types,
        AuditQueryService audits,
        ListQueryResolver queryResolver,
        ObjectAuthorizationResolver objectAuthorization,
        ApiResponseFactory responses
    ) {
        this.tickets = tickets;
        this.types = types;
        this.audits = audits;
        this.queryResolver = queryResolver;
        this.objectAuthorization = objectAuthorization;
        this.responses = responses;
    }

    @PostMapping(value = "/tickets", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Create a Ticket")
    @OpenApiConflict
    @OpenApiNotFound
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.CREATED)
    ResponseEntity<ApiResponse<Map<String, UUID>, ApiResponse.BasicMeta>> create(
        @Valid @RequestBody CreateRequest request,
        JwtAuthenticationToken authentication,
        HttpServletRequest httpRequest
    ) {
        UUID id = AuditContexts.call(auditContext(authentication, httpRequest), () ->
            this.tickets.create(
                request.ticketTypeId(),
                request.title(),
                request.status(),
                createFields(request.customFields()),
                actorId(authentication),
                request.expectedTemplateVersionId()
            )
        );
        return this.responses.created(
            URI.create("/api/v0/tickets/" + id),
            Map.of("id", id),
            "resource.ticket.created",
            "Ticket created"
        );
    }

    @GetMapping("/tickets")
    @QueryOperation("tickets.list")
    @Operation(summary = "List Tickets")
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<List<Response>, ApiResponse.OffsetMeta>> list(
        @ParameterObject @Valid OffsetPageRequest pagination,
        @RequestParam(required = false) @Nullable UUID ticketTypeId,
        @ParameterObject @Valid ListQueryOptions query,
        @RequestParam(required = false) @Nullable String quickFilterBy
    ) {
        ListQuerySpec<TicketInfo> filter = this.queryResolver.resolve(query, quickFilterBy);
        ResolvedObjectAuthorization<TicketInfo> authorization = this.objectAuthorization.resolve();
        OffsetPage<TicketInfo> page = this.tickets.list(
            pagination.getPage(),
            pagination.getPageSize(),
            ticketTypeId,
            filter,
            authorization.predicate()
        );
        return this.responses.ok(
            page.items().stream().map(Response::from).toList(),
            new ApiResponse.OffsetPagination(pagination, page),
            "resource.ticket.listed",
            "Tickets listed"
        );
    }

    @GetMapping("/tickets/{ticketId}")
    @QueryOperation("tickets.read")
    @Operation(summary = "Get a Ticket")
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<DetailResponse, ApiResponse.BasicMeta>> read(@PathVariable UUID ticketId) {
        ResolvedObjectAuthorization<TicketInfo> authorization = this.objectAuthorization.resolve();
        TicketInfo ticket = this.tickets.read(ticketId, authorization.predicate(), authorization.queryContext());
        return this.responses.ok(
            new DetailResponse(
                Response.from(ticket),
                TicketTemplateResponse.from(this.types.getTemplate(ticket.ticketTypeId(), ticket.templateVersionId()))
            ),
            "resource.ticket.read",
            "Ticket read"
        );
    }

    @GetMapping("/tickets/{ticketId}/history")
    @QueryOperation("tickets.history")
    @Operation(summary = "List a Ticket's audit history", operationId = "listTicketHistory")
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<List<HistoryEvent>, ApiResponse.OffsetMeta>> history(
        @PathVariable UUID ticketId,
        @ParameterObject @Valid OffsetPageRequest pagination
    ) {
        ResolvedObjectAuthorization<TicketInfo> history = this.objectAuthorization.resolve();
        ResolvedObjectAuthorization<TicketInfo> read = this.objectAuthorization.resolveOperation("tickets.read");
        this.tickets.requireHistoryAccess(ticketId, read.predicate(), history.predicate(), history.queryContext());
        OffsetPage<AuditLog> page = this.audits.listForEntity(
            "ticket",
            ticketId.toString(),
            pagination.getPage(),
            pagination.getPageSize()
        );
        return this.responses.ok(
            page.items().stream().map(HistoryEvent::from).toList(),
            new ApiResponse.OffsetPagination(pagination, page),
            "resource.ticket.history.listed",
            "Ticket history listed"
        );
    }

    @PatchMapping(value = "/tickets/{ticketId}", consumes = MediaType.APPLICATION_JSON_VALUE)
    @QueryOperation("tickets.update")
    @Operation(summary = "Update a Ticket")
    @OpenApiNotFound
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Response, ApiResponse.BasicMeta>> update(
        @PathVariable UUID ticketId,
        @Valid @RequestBody UpdateRequest request,
        JwtAuthenticationToken authentication,
        HttpServletRequest httpRequest
    ) {
        ResolvedObjectAuthorization<TicketInfo> authorization = this.objectAuthorization.resolve();
        Map<String, @Nullable Object> customFields = request.customFields() == null ? Map.of() : request.customFields();
        TicketInfo updated = AuditContexts.call(auditContext(authentication, httpRequest), () ->
            this.tickets.update(
                ticketId,
                new TicketPatch(request.title(), request.status(), customFields),
                authorization.predicate(),
                authorization.queryContext()
            )
        );
        return this.responses.ok(Response.from(updated), "resource.ticket.updated", "Ticket updated");
    }

    private static Map<String, Object> createFields(@Nullable Map<String, @Nullable Object> supplied) {
        if (supplied == null || supplied.isEmpty()) {
            return Map.of();
        }
        Map<String, Object> values = new LinkedHashMap<>();
        supplied.forEach((key, value) -> {
            Objects.requireNonNull(key);
            if (value != null) {
                values.put(key, value);
            }
        });
        return Map.copyOf(values);
    }

    private static AuditContext auditContext(JwtAuthenticationToken authentication, HttpServletRequest request) {
        String username = authentication.getToken().getClaimAsString("principal_username");
        return AuditContext.user(
            actorId(authentication),
            username == null ? authentication.getName() : username,
            AuditExecutor.web("web"),
            AuditCause.request(request.getRequestId())
        );
    }

    private static UUID actorId(JwtAuthenticationToken authentication) {
        String userId = Objects.requireNonNull(authentication.getToken().getClaimAsString("user_id"));
        return UUID.fromString(userId);
    }

    @Schema(name = "TicketHistoryEvent")
    record HistoryEvent(
        UUID id,
        AuditOperation operation,
        HistoryActor actor,
        Instant occurredAt,
        List<HistoryChange> changes
    ) {
        static HistoryEvent from(AuditLog log) {
            return new HistoryEvent(
                log.id(),
                log.operation(),
                HistoryActor.from(log.actor()),
                log.occurredAt(),
                log.changes().stream().map(HistoryChange::from).toList()
            );
        }
    }

    @Schema(name = "TicketHistoryActor")
    record HistoryActor(UUID id, String username, AuditActor.Type type) {
        static HistoryActor from(AuditActor actor) {
            return new HistoryActor(actor.id(), actor.username(), actor.type());
        }
    }

    @Schema(name = "TicketHistoryChange")
    record HistoryChange(String field, @Nullable Object before, @Nullable Object after, boolean sensitive) {
        static HistoryChange from(AuditChange change) {
            return new HistoryChange(change.field(), change.before(), change.after(), change.sensitive());
        }
    }

    @Schema(name = "TicketInfo")
    record Response(
        UUID id,
        UUID ticketTypeId,
        UUID templateVersionId,
        String title,
        String status,
        UUID createdBy,
        Instant createdAt,
        Instant updatedAt,
        Map<String, Object> customFields
    ) {
        static Response from(TicketInfo ticket) {
            return new Response(
                ticket.id(),
                ticket.ticketTypeId(),
                ticket.templateVersionId(),
                ticket.title(),
                ticket.status(),
                ticket.createdBy(),
                ticket.createdAt(),
                ticket.updatedAt(),
                ticket.customFields()
            );
        }
    }

    @Schema(name = "TicketDetail")
    record DetailResponse(Response ticket, TicketTemplateResponse template) {}

    @Schema(name = "CreateTicketRequest")
    record CreateRequest(
        @NotNull UUID ticketTypeId,
        @NotBlank String title,
        @NotBlank String status,
        @Nullable UUID expectedTemplateVersionId,
        @Nullable Map<String, @Nullable Object> customFields
    ) {}

    @Schema(name = "UpdateTicketRequest")
    record UpdateRequest(
        @Nullable String title,
        @Nullable String status,
        @Nullable Map<String, @Nullable Object> customFields
    ) {}
}
