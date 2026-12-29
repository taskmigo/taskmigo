package io.taskmigo.web.security.accessscope;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.request.AuthorizationContext;
import io.taskmigo.authorization.request.AuthorizationEvidence;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.context.request.RequestAttributes;

/// Reads the access scope in which the current request was decided.
final class DecidedAccessScope {

    private DecidedAccessScope() {}

    static AccessScope of(NativeWebRequest request) {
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
