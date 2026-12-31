package io.taskmigo.web.api.support.objectauthorization;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.AuthorizationRequest;
import io.taskmigo.authorization.request.application.api.RequestAuthorization;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;

/// Asks what another read would show the caller in one access scope, so that an operation that shows part of it follows
/// the same rules.
@Component
public final class ScopedVisibility {

    private final RequestAuthorization authorization;
    private final ObjectAuthorizationResolver objectAuthorization;

    ScopedVisibility(RequestAuthorization authorization, ObjectAuthorizationResolver objectAuthorization) {
        this.authorization = authorization;
        this.objectAuthorization = objectAuthorization;
    }

    /// Returns which objects a GET of the path shows the caller in the access scope, or null when they may not call it.
    ///
    /// @param operation the query operation of that route
    public <Q> @Nullable ResolvedObjectAuthorization<Q> of(
        JwtAuthenticationToken authentication,
        AccessScope accessScope,
        String path,
        String operation
    ) {
        String userId = authentication.getToken().getClaimAsString("user_id");
        if (userId == null) {
            return null;
        }
        var decision = this.authorization.authorize(
            new AuthorizationPrincipal(
                UUID.fromString(userId),
                Objects.requireNonNull(authentication.getToken().getClaimAsString("principal_username"))
            ),
            new AuthorizationRequest("GET", path, Map.of()).in(accessScope)
        );
        return decision.granted() ? this.objectAuthorization.resolve(decision.context(), operation) : null;
    }
}
