package io.taskmigo.web.api.v0.ticket;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.AuthorizationRequest;
import io.taskmigo.authorization.request.application.api.RequestAuthorization;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.identity.user.application.api.UserService;
import io.taskmigo.ticket.application.api.TicketInfo;
import io.taskmigo.ticket.discussion.application.api.CommentInfo;
import io.taskmigo.ticket.discussion.application.api.DiscussionInfo;
import io.taskmigo.ticket.discussion.application.api.TicketDiscussionService;
import io.taskmigo.ticket.discussion.application.api.TicketVisibility;
import io.taskmigo.web.api.support.objectauthorization.ObjectAuthorizationResolver;
import io.taskmigo.web.api.support.objectauthorization.ResolvedObjectAuthorization;
import io.taskmigo.web.api.v0.support.pagination.OffsetPageRequest;
import io.taskmigo.web.api.v0.support.response.ApiResponse;
import io.taskmigo.web.api.v0.support.response.ApiResponseFactory;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiCommonErrors;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiNotFound;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiUnsupportedMediaType;
import io.taskmigo.web.request.RequestIds;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.net.URI;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/// Discussions of a Ticket. Statements decide who may call each route; on top of that, a caller reaches only the
/// discussions of a Ticket that the same caller may read through `GET /tickets/{ticketId}`.
@RestController
@RequestMapping(path = "/tickets/{ticketId}/discussions", version = "0", produces = MediaType.APPLICATION_JSON_VALUE)
@OpenApiCommonErrors
@Tag(name = "Ticket Discussion")
class TicketDiscussionController {

    private static final String TICKET_READ = "tickets.read";

    private final TicketDiscussionService discussions;
    private final UserService users;
    private final RequestAuthorization authorization;
    private final ObjectAuthorizationResolver objectAuthorization;
    private final ApiResponseFactory responses;

    TicketDiscussionController(
        TicketDiscussionService discussions,
        UserService users,
        RequestAuthorization authorization,
        ObjectAuthorizationResolver objectAuthorization,
        ApiResponseFactory responses
    ) {
        this.discussions = discussions;
        this.users = users;
        this.authorization = authorization;
        this.objectAuthorization = objectAuthorization;
        this.responses = responses;
    }

    @GetMapping
    @Operation(summary = "List the discussions of a Ticket", operationId = "listTicketDiscussions")
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<List<DiscussionSummary>, ApiResponse.OffsetMeta>> list(
        @PathVariable UUID ticketId,
        @ParameterObject @Valid OffsetPageRequest pagination,
        JwtAuthenticationToken authentication
    ) {
        OffsetPage<DiscussionInfo> page = this.discussions.list(
            ticketId,
            this.visibility(ticketId, authentication),
            pagination.getPage(),
            pagination.getPageSize()
        );
        Map<UUID, String> names = this.users.displayNames(
            page.items().stream().map(DiscussionInfo::createdBy).toList()
        );
        return this.responses.ok(
            page
                .items()
                .stream()
                .map(discussion -> DiscussionSummary.from(discussion, names))
                .toList(),
            new ApiResponse.OffsetPagination(pagination, page),
            "resource.ticket.discussion.listed",
            "Discussions listed"
        );
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Start a discussion about a Ticket", operationId = "createTicketDiscussion")
    @OpenApiNotFound
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.CREATED)
    ResponseEntity<ApiResponse<Map<String, UUID>, ApiResponse.BasicMeta>> create(
        @PathVariable UUID ticketId,
        @Valid @RequestBody CreateDiscussionRequest input,
        JwtAuthenticationToken authentication,
        HttpServletRequest request
    ) {
        TicketVisibility visibility = this.visibility(ticketId, authentication);
        UUID id = AuditContexts.call(auditContext(authentication, request), () ->
            this.discussions.create(ticketId, input.title(), input.description(), actorId(authentication), visibility)
        );
        return this.responses.created(
            URI.create("/api/v0/tickets/" + ticketId + "/discussions/" + id),
            Map.of("id", id),
            "resource.ticket.discussion.created",
            "Discussion created"
        );
    }

    @GetMapping("/{discussionId}")
    @Operation(summary = "Get a discussion of a Ticket", operationId = "readTicketDiscussion")
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<DiscussionDetail, ApiResponse.BasicMeta>> read(
        @PathVariable UUID ticketId,
        @PathVariable UUID discussionId,
        JwtAuthenticationToken authentication
    ) {
        DiscussionInfo discussion = this.discussions.read(
            ticketId,
            discussionId,
            this.visibility(ticketId, authentication)
        );
        return this.responses.ok(
            DiscussionDetail.from(discussion, this.users.displayNames(List.of(discussion.createdBy()))),
            "resource.ticket.discussion.read",
            "Discussion read"
        );
    }

    @GetMapping("/{discussionId}/comments")
    @Operation(summary = "List the comments of a discussion", operationId = "listTicketComments")
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<List<CommentResponse>, ApiResponse.OffsetMeta>> listComments(
        @PathVariable UUID ticketId,
        @PathVariable UUID discussionId,
        @ParameterObject @Valid OffsetPageRequest pagination,
        JwtAuthenticationToken authentication
    ) {
        OffsetPage<CommentInfo> page = this.discussions.listComments(
            ticketId,
            discussionId,
            this.visibility(ticketId, authentication),
            pagination.getPage(),
            pagination.getPageSize()
        );
        Map<UUID, String> names = this.users.displayNames(page.items().stream().map(CommentInfo::createdBy).toList());
        return this.responses.ok(
            page
                .items()
                .stream()
                .map(comment -> CommentResponse.from(comment, names))
                .toList(),
            new ApiResponse.OffsetPagination(pagination, page),
            "resource.ticket.comment.listed",
            "Comments listed"
        );
    }

    @PostMapping(value = "/{discussionId}/comments", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Add a comment to a discussion", operationId = "createTicketComment")
    @OpenApiNotFound
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.CREATED)
    ResponseEntity<ApiResponse<Map<String, UUID>, ApiResponse.BasicMeta>> addComment(
        @PathVariable UUID ticketId,
        @PathVariable UUID discussionId,
        @Valid @RequestBody CreateCommentRequest input,
        JwtAuthenticationToken authentication,
        HttpServletRequest request
    ) {
        TicketVisibility visibility = this.visibility(ticketId, authentication);
        UUID id = AuditContexts.call(auditContext(authentication, request), () ->
            this.discussions.addComment(ticketId, discussionId, input.body(), actorId(authentication), visibility)
        );
        return this.responses.created(
            URI.create("/api/v0/tickets/" + ticketId + "/discussions/" + discussionId + "/comments"),
            Map.of("id", id),
            "resource.ticket.comment.created",
            "Comment added"
        );
    }

    /// Asks for the access that reading the Ticket itself needs, so a discussion is never visible without its Ticket.
    private TicketVisibility visibility(UUID ticketId, JwtAuthenticationToken authentication) {
        var ticketRead = this.authorization.authorize(
            new AuthorizationPrincipal(actorId(authentication), username(authentication)),
            new AuthorizationRequest("GET", "/api/v0/tickets/" + ticketId, Map.of("ticketId", ticketId.toString()))
        );
        if (!ticketRead.granted()) {
            throw new AccessDeniedException("Access denied");
        }
        ResolvedObjectAuthorization<TicketInfo> tickets = this.objectAuthorization.resolve(
            ticketRead.context(),
            TICKET_READ
        );
        return new TicketVisibility(tickets.predicate(), tickets.queryContext());
    }

    private static AuditContext auditContext(JwtAuthenticationToken authentication, HttpServletRequest request) {
        return AuditContext.user(
            actorId(authentication),
            username(authentication),
            AuditExecutor.web("web"),
            AuditCause.request(RequestIds.of(request).toString())
        );
    }

    private static UUID actorId(JwtAuthenticationToken authentication) {
        return UUID.fromString(Objects.requireNonNull(authentication.getToken().getClaimAsString("user_id")));
    }

    private static String username(JwtAuthenticationToken authentication) {
        String username = authentication.getToken().getClaimAsString("principal_username");
        return username == null ? authentication.getName() : username;
    }

    @Schema(name = "TicketDiscussionAuthor")
    record Author(
        UUID id,
        @Schema(description = "Missing when the account no longer has a name to show") @Nullable String displayName
    ) {
        static Author from(UUID id, Map<UUID, String> names) {
            return new Author(id, names.get(id));
        }
    }

    @Schema(name = "TicketDiscussionSummary")
    record DiscussionSummary(
        UUID id,
        String title,
        Author author,
        Instant createdAt,
        Instant lastActivityAt,
        long commentCount
    ) {
        static DiscussionSummary from(DiscussionInfo discussion, Map<UUID, String> names) {
            return new DiscussionSummary(
                discussion.id(),
                discussion.title(),
                Author.from(discussion.createdBy(), names),
                discussion.createdAt(),
                discussion.lastActivityAt(),
                discussion.commentCount()
            );
        }
    }

    @Schema(name = "TicketDiscussion")
    record DiscussionDetail(
        UUID id,
        String title,
        String description,
        Author author,
        Instant createdAt,
        Instant lastActivityAt,
        long commentCount
    ) {
        static DiscussionDetail from(DiscussionInfo discussion, Map<UUID, String> names) {
            return new DiscussionDetail(
                discussion.id(),
                discussion.title(),
                discussion.description(),
                Author.from(discussion.createdBy(), names),
                discussion.createdAt(),
                discussion.lastActivityAt(),
                discussion.commentCount()
            );
        }
    }

    @Schema(name = "TicketComment")
    record CommentResponse(UUID id, Author author, String body, Instant createdAt) {
        static CommentResponse from(CommentInfo comment, Map<UUID, String> names) {
            return new CommentResponse(
                comment.id(),
                Author.from(comment.createdBy(), names),
                comment.body(),
                comment.createdAt()
            );
        }
    }

    @Schema(name = "CreateTicketDiscussionRequest")
    record CreateDiscussionRequest(
        @Schema(description = "Plain text of at most 200 characters") @NotBlank String title,
        @Schema(description = "Markdown of at most 10,000 characters") @NotBlank String description
    ) {}

    @Schema(name = "CreateTicketCommentRequest")
    record CreateCommentRequest(@Schema(description = "Markdown of at most 10,000 characters") @NotBlank String body) {}
}
