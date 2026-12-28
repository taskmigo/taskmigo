package io.taskmigo.web.api.v0.ticket;

import io.swagger.v3.oas.annotations.Operation;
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
import io.taskmigo.identity.configuration.application.api.ConfigurationService;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.query.QueryOperation;
import io.taskmigo.ticket.application.api.TicketInfo;
import io.taskmigo.ticket.discussion.application.api.CommentAccess;
import io.taskmigo.ticket.discussion.application.api.CommentInfo;
import io.taskmigo.ticket.discussion.application.api.CommentLocation;
import io.taskmigo.ticket.discussion.application.api.CommentTarget;
import io.taskmigo.ticket.discussion.application.api.TicketDiscussionException;
import io.taskmigo.ticket.discussion.application.api.TicketDiscussionService;
import io.taskmigo.ticket.discussion.application.api.TicketVisibility;
import io.taskmigo.web.api.support.objectauthorization.ObjectAuthorizationResolver;
import io.taskmigo.web.api.support.objectauthorization.ResolvedObjectAuthorization;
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
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/// Changes of one comment. The routes stand apart from `/tickets`, so that Statements about Tickets, which may be
/// written for every path below them, never reach comments by accident. The author may always change their comment
/// once Statements let them call the route; anyone else also needs a matching Object Statement. In every case the
/// caller must be able to read the Ticket.
@RestController
@RequestMapping(path = "/ticket-comments/{commentId}", version = "0", produces = MediaType.APPLICATION_JSON_VALUE)
@OpenApiCommonErrors
@Tag(name = "Ticket Discussion")
class TicketCommentController {

    private static final String TICKET_READ = "tickets.read";

    private final TicketDiscussionService discussions;
    private final ConfigurationService configuration;
    private final RequestAuthorization authorization;
    private final ObjectAuthorizationResolver objectAuthorization;
    private final ApiResponseFactory responses;

    TicketCommentController(
        TicketDiscussionService discussions,
        ConfigurationService configuration,
        RequestAuthorization authorization,
        ObjectAuthorizationResolver objectAuthorization,
        ApiResponseFactory responses
    ) {
        this.discussions = discussions;
        this.configuration = configuration;
        this.authorization = authorization;
        this.objectAuthorization = objectAuthorization;
        this.responses = responses;
    }

    @PatchMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    @QueryOperation("tickets.comments.update")
    @Operation(summary = "Edit a comment", operationId = "updateTicketComment")
    @OpenApiNotFound
    @OpenApiConflict
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Void, ApiResponse.BasicMeta>> edit(
        @PathVariable UUID commentId,
        @SelectedOrganization OwnershipContext owner,
        @Valid @RequestBody UpdateCommentRequest input,
        JwtAuthenticationToken authentication,
        HttpServletRequest request
    ) {
        CommentTarget target = this.target(owner, commentId, authentication);
        CommentAccess access = this.access(authentication);
        AuditContexts.run(auditContext(authentication, request), () ->
            this.discussions.editComment(target, input.body(), input.version(), access)
        );
        return this.responses.ok("resource.ticket.comment.updated", "Comment updated");
    }

    @DeleteMapping
    @QueryOperation("tickets.comments.delete")
    @Operation(summary = "Delete a comment, which stays restorable for a while", operationId = "deleteTicketComment")
    @OpenApiNotFound
    @OpenApiConflict
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Void, ApiResponse.BasicMeta>> delete(
        @PathVariable UUID commentId,
        @SelectedOrganization OwnershipContext owner,
        JwtAuthenticationToken authentication,
        HttpServletRequest request
    ) {
        CommentTarget target = this.target(owner, commentId, authentication);
        CommentAccess access = this.access(authentication);
        int retentionDays = this.configuration.commentRetentionDays();
        AuditContexts.run(auditContext(authentication, request), () ->
            this.discussions.deleteComment(target, retentionDays, access)
        );
        return this.responses.ok("resource.ticket.comment.deleted", "Comment deleted");
    }

    @PostMapping("/restore")
    @QueryOperation("tickets.comments.restore")
    @Operation(summary = "Restore a deleted comment", operationId = "restoreTicketComment")
    @OpenApiNotFound
    @OpenApiConflict
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Void, ApiResponse.BasicMeta>> restore(
        @PathVariable UUID commentId,
        @SelectedOrganization OwnershipContext owner,
        JwtAuthenticationToken authentication,
        HttpServletRequest request
    ) {
        CommentTarget target = this.target(owner, commentId, authentication);
        CommentAccess access = this.access(authentication);
        AuditContexts.run(auditContext(authentication, request), () -> this.discussions.restoreComment(target, access));
        return this.responses.ok("resource.ticket.comment.restored", "Comment restored");
    }

    /// Asks for the access that reading the Ticket itself needs, so a comment is never reached without its Ticket.
    private CommentTarget target(OwnershipContext owner, UUID commentId, JwtAuthenticationToken authentication) {
        CommentLocation location = this.discussions.locate(owner, commentId);
        String ticketId = location.ticketId().toString();
        var ticketRead = this.authorization.authorize(
            new AuthorizationPrincipal(actorId(authentication), username(authentication)),
            new AuthorizationRequest("GET", "/api/v0/tickets/" + ticketId, Map.of("ticketId", ticketId)).in(
                AccessScope.organization(owner.organizationId())
            )
        );
        if (!ticketRead.granted()) {
            throw new TicketDiscussionException(DomainFailureType.NOT_FOUND, "Unknown comment");
        }
        ResolvedObjectAuthorization<TicketInfo> tickets = this.objectAuthorization.resolve(
            ticketRead.context(),
            TICKET_READ
        );
        return new CommentTarget(
            location.ticketId(),
            location.discussionId(),
            commentId,
            new TicketVisibility(owner, tickets.predicate(), tickets.queryContext())
        );
    }

    /// The access of the caller to other people's comments through the route of the current request.
    private CommentAccess access(JwtAuthenticationToken authentication) {
        ResolvedObjectAuthorization<CommentInfo> comments = this.objectAuthorization.resolve();
        return new CommentAccess(
            actorId(authentication),
            new CommentAccess.Grant(comments.predicate(), comments.queryContext())
        );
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

    @Schema(name = "UpdateTicketCommentRequest")
    record UpdateCommentRequest(
        @Schema(description = "Markdown of at most 10,000 characters") @NotBlank String body,
        @Schema(description = "The version of the comment that was edited") @NotNull @PositiveOrZero Long version
    ) {}
}
