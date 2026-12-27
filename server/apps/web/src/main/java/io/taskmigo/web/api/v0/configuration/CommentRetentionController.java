package io.taskmigo.web.api.v0.configuration;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.identity.configuration.application.api.ConfigurationService;
import io.taskmigo.web.api.v0.support.response.ApiResponse;
import io.taskmigo.web.api.v0.support.response.ApiResponseFactory;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiCommonErrors;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiUnsupportedMediaType;
import io.taskmigo.web.request.RequestIds;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.util.Objects;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/// The system-wide retention of deleted comments. A path of its own, so that Statements can keep it to System
/// Operators without restricting the rest of the configuration.
@RestController
@RequestMapping(path = "/configuration/comment-retention", version = "0", produces = MediaType.APPLICATION_JSON_VALUE)
@OpenApiCommonErrors
@Tag(name = "Configuration")
class CommentRetentionController {

    private final ConfigurationService configuration;
    private final ApiResponseFactory responses;

    CommentRetentionController(ConfigurationService configuration, ApiResponseFactory responses) {
        this.configuration = configuration;
        this.responses = responses;
    }

    @GetMapping
    @Operation(summary = "Get how long deleted comments stay restorable", operationId = "getCommentRetention")
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Response, ApiResponse.BasicMeta>> get() {
        return this.responses.ok(
            new Response(this.configuration.commentRetentionDays()),
            "resource.configuration.comment-retention.read",
            "Comment retention read"
        );
    }

    @PatchMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Change the retention of later deletions", operationId = "updateCommentRetention")
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Response, ApiResponse.BasicMeta>> update(
        @Valid @RequestBody Request input,
        JwtAuthenticationToken authentication,
        HttpServletRequest request
    ) {
        String username = authentication.getToken().getClaimAsString("principal_username");
        AuditContext context = AuditContext.user(
            UUID.fromString(Objects.requireNonNull(authentication.getToken().getClaimAsString("user_id"))),
            username == null ? authentication.getName() : username,
            AuditExecutor.web("web"),
            AuditCause.request(RequestIds.of(request).toString())
        );
        int days = AuditContexts.call(context, () -> this.configuration.updateCommentRetentionDays(input.days()));
        return this.responses.ok(
            new Response(days),
            "resource.configuration.comment-retention.updated",
            "Comment retention updated"
        );
    }

    @Schema(name = "CommentRetention")
    record Response(int days) {}

    @Schema(name = "PatchCommentRetention")
    record Request(
        @Schema(description = "Whole days of 24 hours", minimum = "1", maximum = "3650")
        @NotNull
        @Min(1)
        @Max(ConfigurationService.MAX_COMMENT_RETENTION_DAYS)
        Integer days
    ) {}
}
