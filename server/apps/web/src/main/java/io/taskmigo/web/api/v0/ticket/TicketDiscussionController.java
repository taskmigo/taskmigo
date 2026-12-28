package io.taskmigo.web.api.v0.ticket;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.AuthorizationRequest;
import io.taskmigo.authorization.request.application.api.RequestAuthorization;
import io.taskmigo.foundation.DomainFailureType;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.identity.user.application.api.UserService;
import io.taskmigo.organization.application.api.WorkOwnershipService;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.ticket.application.api.TicketInfo;
import io.taskmigo.ticket.discussion.application.api.CommentAccess;
import io.taskmigo.ticket.discussion.application.api.CommentInfo;
import io.taskmigo.ticket.discussion.application.api.CommentRevisionInfo;
import io.taskmigo.ticket.discussion.application.api.CommentTarget;
import io.taskmigo.ticket.discussion.application.api.DiscussionInfo;
import io.taskmigo.ticket.discussion.application.api.SortDirection;
import io.taskmigo.ticket.discussion.application.api.TicketDiscussionException;
import io.taskmigo.ticket.discussion.application.api.TicketDiscussionService;
import io.taskmigo.ticket.discussion.application.api.TicketVisibility;
import io.taskmigo.web.api.support.objectauthorization.ObjectAuthorizationResolver;
import io.taskmigo.web.api.support.objectauthorization.ResolvedObjectAuthorization;
import io.taskmigo.web.api.v0.support.pagination.OffsetPageRequest;
import io.taskmigo.web.api.v0.support.response.ApiResponse;
import io.taskmigo.web.api.v0.support.response.ApiResponseFactory;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiCommonErrors;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiConflict;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiNotFound;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiUnsupportedMediaType;
import io.taskmigo.web.request.RequestIds;
import io.taskmigo.web.security.accessscope.SelectedOrganization;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.time.Instant;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Stream;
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
import org.springframework.web.bind.annotation.RequestParam;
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
    private static final String UPDATE_COMMENT = "tickets.comments.update";
    private static final String DELETE_COMMENT = "tickets.comments.delete";
    private static final String RESTORE_COMMENT = "tickets.comments.restore";

    private final TicketDiscussionService discussions;
    private final UserService users;
    private final WorkOwnershipService ownership;
    private final RequestAuthorization authorization;
    private final ObjectAuthorizationResolver objectAuthorization;
    private final ApiResponseFactory responses;

    TicketDiscussionController(
        TicketDiscussionService discussions,
        UserService users,
        WorkOwnershipService ownership,
        RequestAuthorization authorization,
        ObjectAuthorizationResolver objectAuthorization,
        ApiResponseFactory responses
    ) {
        this.discussions = discussions;
        this.users = users;
        this.ownership = ownership;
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
        @SelectedOrganization OwnershipContext owner,
        @ParameterObject @Valid OffsetPageRequest pagination,
        @Parameter(
            description = "Order by the time the discussion was started",
            schema = @Schema(allowableValues = { "asc", "desc" }, defaultValue = "desc")
        ) @RequestParam(defaultValue = "desc") String order,
        JwtAuthenticationToken authentication
    ) {
        OffsetPage<DiscussionInfo> page = this.discussions.list(
            ticketId,
            this.visibility(owner, ticketId, authentication),
            direction(order),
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
    @OpenApiConflict
    @OpenApiNotFound
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.CREATED)
    ResponseEntity<ApiResponse<Map<String, UUID>, ApiResponse.BasicMeta>> create(
        @PathVariable UUID ticketId,
        @SelectedOrganization OwnershipContext owner,
        @Valid @RequestBody CreateDiscussionRequest input,
        JwtAuthenticationToken authentication,
        HttpServletRequest request
    ) {
        TicketVisibility visibility = this.visibility(owner, ticketId, authentication);
        UUID id = AuditContexts.call(auditContext(authentication, request), () ->
            this.discussions.create(ticketId, input.title(), input.description(), actorId(authentication), visibility)
        );
        return this.responses.created(
            WorkLocations.of(owner, "/tickets/" + ticketId + "/discussions/" + id),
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
        @SelectedOrganization OwnershipContext owner,
        JwtAuthenticationToken authentication
    ) {
        DiscussionInfo discussion = this.discussions.read(
            ticketId,
            discussionId,
            this.visibility(owner, ticketId, authentication)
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
        @SelectedOrganization OwnershipContext owner,
        @ParameterObject @Valid OffsetPageRequest pagination,
        @Parameter(
            description = "Order by the time the comment was written",
            schema = @Schema(allowableValues = { "asc", "desc" }, defaultValue = "desc")
        ) @RequestParam(defaultValue = "desc") String order,
        JwtAuthenticationToken authentication
    ) {
        OffsetPage<CommentInfo> page = this.discussions.listComments(
            ticketId,
            discussionId,
            this.visibility(owner, ticketId, authentication),
            direction(order),
            pagination.getPage(),
            pagination.getPageSize()
        );
        Map<UUID, String> names = this.users.displayNames(
            page
                .items()
                .stream()
                .flatMap(comment ->
                    comment.deletion() == null
                        ? Stream.of(comment.createdBy())
                        : Stream.of(comment.createdBy(), comment.deletion().deletedBy())
                )
                .toList()
        );
        Map<UUID, CommentPermissions> permissions = this.permissions(owner, page.items(), authentication);
        return this.responses.ok(
            page
                .items()
                .stream()
                .map(comment ->
                    CommentResponse.from(
                        comment,
                        names,
                        permissions.getOrDefault(comment.id(), CommentPermissions.NONE)
                    )
                )
                .toList(),
            new ApiResponse.OffsetPagination(pagination, page),
            "resource.ticket.comment.listed",
            "Comments listed"
        );
    }

    @PostMapping(value = "/{discussionId}/comments", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Add a comment to a discussion", operationId = "createTicketComment")
    @OpenApiConflict
    @OpenApiNotFound
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.CREATED)
    ResponseEntity<ApiResponse<Map<String, UUID>, ApiResponse.BasicMeta>> addComment(
        @PathVariable UUID ticketId,
        @PathVariable UUID discussionId,
        @SelectedOrganization OwnershipContext owner,
        @Valid @RequestBody CreateCommentRequest input,
        JwtAuthenticationToken authentication,
        HttpServletRequest request
    ) {
        TicketVisibility visibility = this.visibility(owner, ticketId, authentication);
        UUID id = AuditContexts.call(auditContext(authentication, request), () ->
            this.discussions.addComment(ticketId, discussionId, input.body(), actorId(authentication), visibility)
        );
        return this.responses.created(
            WorkLocations.of(owner, "/tickets/" + ticketId + "/discussions/" + discussionId + "/comments"),
            Map.of("id", id),
            "resource.ticket.comment.created",
            "Comment added"
        );
    }

    @GetMapping("/{discussionId}/comments/{commentId}/revisions")
    @Operation(summary = "List the revisions of an edited comment", operationId = "listTicketCommentRevisions")
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<List<RevisionResponse>, ApiResponse.BasicMeta>> revisions(
        @PathVariable UUID ticketId,
        @PathVariable UUID discussionId,
        @PathVariable UUID commentId,
        @SelectedOrganization OwnershipContext owner,
        JwtAuthenticationToken authentication
    ) {
        List<CommentRevisionInfo> revisions = this.discussions.listRevisions(
            this.target(owner, ticketId, discussionId, commentId, authentication)
        );
        Map<UUID, String> names = this.users.displayNames(
            revisions.stream().map(CommentRevisionInfo::editorId).toList()
        );
        return this.responses.ok(
            revisions
                .stream()
                .map(revision -> RevisionResponse.from(revision, names))
                .toList(),
            "resource.ticket.comment.revisions.listed",
            "Comment revisions listed"
        );
    }

    private CommentTarget target(
        OwnershipContext owner,
        UUID ticketId,
        UUID discussionId,
        UUID commentId,
        JwtAuthenticationToken authentication
    ) {
        return new CommentTarget(ticketId, discussionId, commentId, this.visibility(owner, ticketId, authentication));
    }

    /// Tells what the caller could do with each listed comment by asking what each route would decide.
    private Map<UUID, CommentPermissions> permissions(
        OwnershipContext owner,
        List<CommentInfo> comments,
        JwtAuthenticationToken authentication
    ) {
        if (comments.isEmpty() || !this.ownership.isWritable(owner)) {
            return Map.of();
        }
        String path = "/api/v0/ticket-comments/" + comments.getFirst().id();
        Map<String, String> variables = Map.of("commentId", comments.getFirst().id().toString());
        List<UUID> ids = comments.stream().map(CommentInfo::id).toList();
        AccessScope accessScope = AccessScope.organization(owner.organizationId());
        AuthorizationRequest update = new AuthorizationRequest("PATCH", path, variables).in(accessScope);
        AuthorizationRequest delete = new AuthorizationRequest("DELETE", path, variables).in(accessScope);
        AuthorizationRequest restore = new AuthorizationRequest("POST", path + "/restore", variables).in(accessScope);
        Set<UUID> editable = this.permitted(update, UPDATE_COMMENT, comments, ids, authentication);
        Set<UUID> deletable = this.permitted(delete, DELETE_COMMENT, comments, ids, authentication);
        Set<UUID> restorable = this.permitted(restore, RESTORE_COMMENT, comments, ids, authentication);
        Map<UUID, CommentPermissions> result = new HashMap<>();
        for (CommentInfo comment : comments) {
            CommentInfo.Deletion deletion = comment.deletion();
            result.put(
                comment.id(),
                new CommentPermissions(
                    deletion == null && editable.contains(comment.id()),
                    deletion == null && deletable.contains(comment.id()),
                    deletion != null && deletion.restorable() && restorable.contains(comment.id())
                )
            );
        }
        return result;
    }

    private Set<UUID> permitted(
        AuthorizationRequest request,
        String operation,
        List<CommentInfo> comments,
        List<UUID> ids,
        JwtAuthenticationToken authentication
    ) {
        UUID actorId = actorId(authentication);
        var route = this.authorization.authorize(
            new AuthorizationPrincipal(actorId, username(authentication)),
            request
        );
        if (!route.granted()) {
            return Set.of();
        }
        ResolvedObjectAuthorization<CommentInfo> others = this.objectAuthorization.resolve(route.context(), operation);
        Set<UUID> result = new HashSet<>(
            this.discussions.reachable(
                ids,
                new CommentAccess(actorId, new CommentAccess.Grant(others.predicate(), others.queryContext()))
            )
        );
        comments
            .stream()
            .filter(comment -> comment.createdBy().equals(actorId))
            .forEach(comment -> result.add(comment.id()));
        return result;
    }

    /// Asks for the access that reading the Ticket itself needs, so a discussion is never visible without its Ticket.
    private TicketVisibility visibility(OwnershipContext owner, UUID ticketId, JwtAuthenticationToken authentication) {
        var ticketRead = this.authorization.authorize(
            new AuthorizationPrincipal(actorId(authentication), username(authentication)),
            new AuthorizationRequest("GET", "/api/v0/tickets/" + ticketId, Map.of("ticketId", ticketId.toString())).in(
                AccessScope.organization(owner.organizationId())
            )
        );
        if (!ticketRead.granted()) {
            throw new AccessDeniedException("Access denied");
        }
        ResolvedObjectAuthorization<TicketInfo> tickets = this.objectAuthorization.resolve(
            ticketRead.context(),
            TICKET_READ
        );
        return new TicketVisibility(owner, tickets.predicate(), tickets.queryContext());
    }

    private static SortDirection direction(String order) {
        return switch (order) {
            case "asc" -> SortDirection.OLDEST_FIRST;
            case "desc" -> SortDirection.NEWEST_FIRST;
            default -> throw new TicketDiscussionException(
                DomainFailureType.INVALID_INPUT,
                "Order must be asc or desc"
            );
        };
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
    record CommentResponse(
        UUID id,
        Author author,
        @Schema(description = "Missing while the comment is deleted") @Nullable String body,
        Instant createdAt,
        @Schema(description = "Send it back to edit this state of the comment") long version,
        @Schema(description = "When the content last changed") @Nullable Instant editedAt,
        @Nullable CommentDeletion deletion,
        CommentPermissions permissions
    ) {
        static CommentResponse from(CommentInfo comment, Map<UUID, String> names, CommentPermissions permissions) {
            CommentInfo.Deletion deletion = comment.deletion();
            return new CommentResponse(
                comment.id(),
                Author.from(comment.createdBy(), names),
                comment.body(),
                comment.createdAt(),
                comment.version(),
                comment.editedAt(),
                deletion == null
                    ? null
                    : new CommentDeletion(
                          deletion.deletedAt(),
                          Author.from(deletion.deletedBy(), names),
                          deletion.expiresAt(),
                          deletion.purged(),
                          deletion.restorable()
                      ),
                permissions
            );
        }
    }

    @Schema(name = "TicketCommentDeletion")
    record CommentDeletion(
        Instant deletedAt,
        Author deletedBy,
        @Schema(description = "From this moment on the content cannot be restored") Instant expiresAt,
        boolean purged,
        boolean restorable
    ) {}

    @Schema(name = "TicketCommentPermissions")
    record CommentPermissions(boolean edit, boolean delete, boolean restore) {
        /// Nothing can be done, as in an archived Organization.
        static final CommentPermissions NONE = new CommentPermissions(false, false, false);
    }

    @Schema(name = "TicketCommentRevision")
    record RevisionResponse(int number, String body, Author editor, Instant createdAt) {
        static RevisionResponse from(CommentRevisionInfo revision, Map<UUID, String> names) {
            return new RevisionResponse(
                revision.number(),
                revision.body(),
                Author.from(revision.editorId(), names),
                revision.createdAt()
            );
        }
    }

    @Schema(name = "CreateTicketCommentRequest")
    record CreateCommentRequest(@Schema(description = "Markdown of at most 10,000 characters") @NotBlank String body) {}

    @Schema(name = "CreateTicketDiscussionRequest")
    record CreateDiscussionRequest(
        @Schema(description = "Plain text of at most 200 characters") @NotBlank String title,
        @Schema(description = "Markdown of at most 10,000 characters") @NotBlank String description
    ) {}
}
