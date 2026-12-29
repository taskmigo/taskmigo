package io.taskmigo.web.security.accessscope;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.request.AuthorizationContext;
import io.taskmigo.authorization.request.AuthorizationEvidence;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.context.request.RequestAttributes;

/// Reads the access scope in which the current request was decided.
public final class DecidedAccessScope {

    private static final String ATTRIBUTE = "taskmigo.authorization.access-scope";

    private DecidedAccessScope() {}

    /// Keeps the access scope of a request that no Statement had to decide.
    public static void keep(HttpServletRequest request, AccessScope accessScope) {
        request.setAttribute(ATTRIBUTE, accessScope);
    }

    static AccessScope of(NativeWebRequest request) {
        if (request.getAttribute(ATTRIBUTE, RequestAttributes.SCOPE_REQUEST) instanceof AccessScope kept) {
            return kept;
        }
        AuthorizationEvidence evidence =
            request.getAttribute(AuthorizationContext.ATTRIBUTE, RequestAttributes.SCOPE_REQUEST) instanceof
                AuthorizationContext context
                ? context.evidence()
                : null;
        if (evidence == null) {
            throw new IllegalStateException("The access scope of the request was not decided");
        }
        return evidence.request().accessScope();
    }
}
