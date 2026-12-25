package io.taskmigo.web.api.v0.support.audit;

import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.web.request.RequestIds;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Objects;
import java.util.UUID;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

/// Attributes a change to the signed-in User and the request that made it.
public final class RequestAuditContexts {

    private RequestAuditContexts() {}

    public static AuditContext of(JwtAuthenticationToken authentication, HttpServletRequest request) {
        String userId = Objects.requireNonNull(authentication.getToken().getClaimAsString("user_id"));
        String username = authentication.getToken().getClaimAsString("principal_username");
        return AuditContext.user(
            UUID.fromString(userId),
            username == null ? authentication.getName() : username,
            AuditExecutor.web("web"),
            AuditCause.request(RequestIds.of(request).toString())
        );
    }
}
