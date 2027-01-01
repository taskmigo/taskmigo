package io.taskmigo.web.api.v0.auth.user;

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
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.identity.user.application.api.UserCredentialService;
import io.taskmigo.query.QueryOperation;
import io.taskmigo.web.api.support.objectauthorization.ObjectAuthorizationResolver;
import io.taskmigo.web.api.support.objectauthorization.ResolvedObjectAuthorization;
import io.taskmigo.web.api.v0.support.response.ApiResponse;
import io.taskmigo.web.api.v0.support.response.ApiResponseFactory;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiCommonErrors;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiConflict;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiNotFound;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiUnsupportedMediaType;
import io.taskmigo.web.request.JsonRequestBody;
import io.taskmigo.web.security.CredentialRevisionClaim;
import io.taskmigo.web.security.PasswordPolicy;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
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
@Tag(name = "User")
class UserPasswordController {

    private final UserCredentialService credentials;
    private final PasswordEncoder encoder;
    private final PasswordPolicy policy;
    private final RequestAuthorization authorization;
    private final ObjectAuthorizationResolver objectAuthorization;
    private final ApiResponseFactory responses;

    UserPasswordController(
        UserCredentialService credentials,
        PasswordEncoder encoder,
        PasswordPolicy policy,
        RequestAuthorization authorization,
        ObjectAuthorizationResolver objectAuthorization,
        ApiResponseFactory responses
    ) {
        this.credentials = credentials;
        this.encoder = encoder;
        this.policy = policy;
        this.authorization = authorization;
        this.objectAuthorization = objectAuthorization;
        this.responses = responses;
    }

    @GetMapping("/users/{userId}/password")
    @QueryOperation("identity.users.password")
    @Operation(summary = "Check permission to set a user password", operationId = "checkUserPasswordPermission")
    @OpenApiNotFound
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Void, ApiResponse.BasicMeta>> check(
        @PathVariable UUID userId,
        JwtAuthenticationToken authentication,
        HttpServletRequest request
    ) {
        UUID actorId = actor(authentication);
        ResolvedObjectAuthorization<UserInfo> target = this.decideAgain(
            authentication,
            new AuthorizationRequest("POST", request.getRequestURI(), Map.of("userId", userId.toString()))
        );
        this.credentials.requireTarget(actorId, userId, target.predicate());
        return this.responses.ok("resource.user.password.allowed", "Password replacement is allowed");
    }

    @PostMapping(value = "/users/{userId}/password", consumes = MediaType.APPLICATION_JSON_VALUE)
    @QueryOperation("identity.users.password")
    @Operation(summary = "Set a user password", operationId = "setUserPassword")
    @OpenApiNotFound
    @OpenApiConflict
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Void, ApiResponse.BasicMeta>> set(
        @PathVariable UUID userId,
        @Valid @RequestBody PasswordRequest input,
        JwtAuthenticationToken authentication,
        HttpServletRequest request
    ) {
        UUID actorId = actor(authentication);
        ResolvedObjectAuthorization<UserInfo> target = this.objectAuthorization.resolve();
        this.credentials.requireTarget(actorId, userId, target.predicate());
        this.policy.validate(input.password());
        String encoded = this.encoder.encode(Objects.requireNonNull(input.password()));
        AuditContexts.run(
            AuditContext.user(
                actorId,
                username(authentication),
                AuditExecutor.web("web"),
                AuditCause.request(request.getRequestId())
            ),
            () ->
                this.credentials.setPassword(
                    actorId,
                    userId,
                    () -> {
                        this.requireActorStillAuthenticates(authentication);
                        return this.<UserInfo>decideAgain(
                            authentication,
                            new AuthorizationRequest(
                                "POST",
                                request.getRequestURI(),
                                Map.of("userId", userId.toString()),
                                new JsonRequestBody(request)
                            )
                        ).predicate();
                    },
                    encoded,
                    Objects.requireNonNull(input.changeRequired())
                )
        );
        return this.responses.ok("resource.user.password.set", "Password set");
    }

    /// The sign-in condition that let the request in, applied again under the lock that the password is stored with.
    private void requireActorStillAuthenticates(JwtAuthenticationToken authentication) {
        long revision = CredentialRevisionClaim.read(authentication.getToken());
        if (!this.credentials.holdAuthenticatingActor(actor(authentication), revision)) {
            throw new AccessDeniedException("Access denied");
        }
    }

    /// Decides the Request and Object Statements of the password change from what is stored now.
    private <Q> ResolvedObjectAuthorization<Q> decideAgain(
        JwtAuthenticationToken authentication,
        AuthorizationRequest change
    ) {
        var decision = this.authorization.authorize(
            new AuthorizationPrincipal(actor(authentication), username(authentication)),
            change
        );
        if (!decision.granted()) {
            throw new AccessDeniedException("Access denied");
        }
        return this.objectAuthorization.resolve(decision.context());
    }

    private static UUID actor(JwtAuthenticationToken authentication) {
        if (!"user".equals(authentication.getToken().getClaimAsString("principal_type"))) {
            throw new AccessDeniedException("Access denied");
        }
        return UUID.fromString(Objects.requireNonNull(authentication.getToken().getClaimAsString("user_id")));
    }

    private static String username(JwtAuthenticationToken authentication) {
        return Objects.requireNonNull(authentication.getToken().getClaimAsString("principal_username"));
    }

    @Schema(name = "SetUserPasswordRequest")
    record PasswordRequest(
        @Schema(accessMode = Schema.AccessMode.WRITE_ONLY) @NotNull @Nullable String password,
        @NotNull @Nullable Boolean changeRequired
    ) {
        @Override
        public String toString() {
            return "PasswordRequest[redacted]";
        }
    }
}
