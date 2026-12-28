package io.taskmigo.web.security;

import io.taskmigo.authorization.core.AccessScope;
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
import io.taskmigo.web.api.support.SelfServiceRoutes;
import io.taskmigo.web.request.JsonRequestBody;
import io.taskmigo.web.request.RequestRecording;
import io.taskmigo.web.security.accessscope.AccessScopeSelection;
import io.taskmigo.web.security.accessscope.DecidedAccessScope;
import io.taskmigo.web.security.accessscope.ScopeSupport;
import io.taskmigo.web.security.objectauthorization.ApiRoute;
import io.taskmigo.web.security.objectauthorization.ApiRouteCatalog;
import jakarta.servlet.http.HttpServletRequest;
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

    private final RequestAuthorization authorization;
    private final UserService users;
    private final ApiRouteCatalog routes;
    private final AccessScopeSelection scopes;

    RequestAuthorizationManager(
        RequestAuthorization authorization,
        UserService users,
        ApiRouteCatalog routes,
        AccessScopeSelection scopes
    ) {
        this.authorization = authorization;
        this.users = users;
        this.routes = routes;
        this.scopes = scopes;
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
            // #688: The framework answers HEAD with the GET operation, so the Statements for GET decide both.
            String method = context.getRequest().getMethod().equals("HEAD") ? "GET" : context.getRequest().getMethod();
            String path = context.getRequest().getRequestURI();
            AccessScope accessScope = this.accessScope(context.getRequest(), method, path);
            if (accessScope == null) {
                return new AuthorizationDecision(false);
            }
            if ("user".equals(principalType) && SelfServiceRoutes.contains(path)) {
                DecidedAccessScope.keep(context.getRequest(), accessScope);
                return new AuthorizationDecision(true);
            }
            Object cachedDecision = context.getRequest().getAttribute(DECISION_ATTRIBUTE);
            if (cachedDecision instanceof Boolean decision) {
                return new AuthorizationDecision(decision);
            }
            RequestAuthorizationResult result = this.authorization.authorize(
                new AuthorizationPrincipal(id, principalUsername(jwt, current)),
                new AuthorizationRequest(
                    accessScope,
                    method,
                    path,
                    this.routes.variables(method, path),
                    new JsonRequestBody(context.getRequest(), this.routes.bodyLists(method, path))
                )
            );
            context.getRequest().setAttribute(AuthorizationContext.ATTRIBUTE, result.context());
            context.getRequest().setAttribute(DECISION_ATTRIBUTE, result.granted());
            return new AuthorizationDecision(result.granted());
        } catch (UserException exception) {
            LOGGER.warn("Request authorization failed closed for principal {}", userId, exception);
            return new AuthorizationDecision(false);
        }
    }

    /// Returns where the request is decided, or null when its selection must be refused.
    private @Nullable AccessScope accessScope(HttpServletRequest request, String method, String path) {
        ScopeSupport support = this.routes.find(method, path).map(ApiRoute::scopes).orElse(ScopeSupport.NONE);
        return this.scopes.select(request.getQueryString(), support, method).orElse(null);
    }

    private static String principalUsername(Jwt jwt, Authentication authentication) {
        String username = jwt.getClaimAsString("principal_username");
        return username == null ? authentication.getName() : username;
    }
}
