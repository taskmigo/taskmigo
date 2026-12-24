package io.taskmigo.web.security;

import io.taskmigo.authorization.request.AuthorizationContext;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.AuthorizationRequest;
import io.taskmigo.authorization.request.RequestAuthorizationResult;
import io.taskmigo.authorization.request.application.api.RequestAuthorization;
import io.taskmigo.identity.user.AuthenticationInfo;
import io.taskmigo.identity.user.UserException;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.identity.user.UserStatus;
import io.taskmigo.identity.user.application.api.UserService;
import io.taskmigo.web.request.RequestRecording;
import java.util.UUID;
import java.util.function.Supplier;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.authorization.AuthorizationManager;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.web.access.intercept.RequestAuthorizationContext;
import org.springframework.stereotype.Component;

/// Applies effective request Statements before a versioned API controller is invoked.
@Component
final class RequestAuthorizationManager implements AuthorizationManager<RequestAuthorizationContext> {

    private static final Logger LOGGER = LoggerFactory.getLogger(RequestAuthorizationManager.class);

    private static final String DECISION_ATTRIBUTE = "taskmigo.authorization.request.decision";

    /// A signed-in User always manages their own settings; no Statement is needed.
    private static final String SELF_SERVICE_PATH = "/api/v0/me/settings";

    private final RequestAuthorization authorization;
    private final UserService users;

    RequestAuthorizationManager(RequestAuthorization authorization, UserService users) {
        this.authorization = authorization;
        this.users = users;
    }

    @Override
    public AuthorizationDecision authorize(
        Supplier<? extends @Nullable Authentication> authentication,
        RequestAuthorizationContext context
    ) {
        Authentication current = authentication.get();
        if (current == null) {
            return new AuthorizationDecision(false);
        }
        if (!(current instanceof JwtAuthenticationToken token)) {
            return new AuthorizationDecision(false);
        }
        Jwt jwt = token.getToken();
        String principalType = jwt.getClaimAsString("principal_type");
        if (!"user".equals(principalType) && !"service".equals(principalType)) {
            return new AuthorizationDecision(false);
        }

        String userId = jwt.getClaimAsString("user_id");
        if (userId == null) {
            return new AuthorizationDecision(false);
        }

        UUID id;
        try {
            id = UUID.fromString(userId);
        } catch (IllegalArgumentException exception) {
            return new AuthorizationDecision(false);
        }
        try {
            String displayName;
            if ("user".equals(principalType)) {
                long revision = CredentialRevisionClaim.read(jwt);
                AuthenticationInfo user = this.users.findForAuthentication(id).orElse(null);
                if (user == null || !user.permitsNormalAuthentication(revision)) {
                    return new AuthorizationDecision(false);
                }
                displayName = user.displayName();
            } else {
                UserInfo user = this.users.require(id);
                if (user.status() != UserStatus.ACTIVE) {
                    return new AuthorizationDecision(false);
                }
                displayName = user.displayName();
            }
            RequestRecording.actorName(context.getRequest(), displayName);
            String requestPath = context.getRequest().getRequestURI();
            if ("user".equals(principalType) && SELF_SERVICE_PATH.equals(requestPath)) {
                return new AuthorizationDecision(true);
            }
            Object cachedDecision = context.getRequest().getAttribute(DECISION_ATTRIBUTE);
            if (cachedDecision instanceof Boolean decision) {
                return new AuthorizationDecision(decision);
            }
            String method = context.getRequest().getMethod();
            String path = context.getRequest().getRequestURI();
            RequestAuthorizationResult result = this.authorization.authorize(
                new AuthorizationPrincipal(id, principalUsername(jwt, current)),
                new AuthorizationRequest(method, path, context.getVariables())
            );
            context.getRequest().setAttribute(AuthorizationContext.ATTRIBUTE, result.context());
            context.getRequest().setAttribute(DECISION_ATTRIBUTE, result.granted());
            return new AuthorizationDecision(result.granted());
        } catch (UserException exception) {
            LOGGER.warn("Request authorization failed closed for principal {}", userId, exception);
            return new AuthorizationDecision(false);
        }
    }

    private static String principalUsername(Jwt jwt, Authentication authentication) {
        String username = jwt.getClaimAsString("principal_username");
        return username == null ? authentication.getName() : username;
    }
}
