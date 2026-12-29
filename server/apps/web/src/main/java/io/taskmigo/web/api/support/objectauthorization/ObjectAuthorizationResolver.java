package io.taskmigo.web.api.support.objectauthorization;

import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.authorization.object.application.api.ObjectAuthorization;
import io.taskmigo.authorization.request.AuthorizationContext;
import io.taskmigo.authorization.request.AuthorizationEvidence;
import io.taskmigo.web.api.support.query.QueryRequestContextResolver;
import io.taskmigo.web.api.support.query.ResolvedQueryRequestContext;
import io.taskmigo.web.request.RequestRecording;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Objects;
import org.springframework.stereotype.Component;

/// Resolves Object Authorization from server-owned request security state for the current Query operation.
@Component
public final class ObjectAuthorizationResolver {

    private final ObjectAuthorization authorization;
    private final QueryRequestContextResolver queryContexts;
    private final HttpServletRequest request;
    private final RequestRecording recording;

    public ObjectAuthorizationResolver(
        ObjectAuthorization authorization,
        QueryRequestContextResolver queryContexts,
        HttpServletRequest request,
        RequestRecording recording
    ) {
        this.authorization = Objects.requireNonNull(authorization);
        this.queryContexts = Objects.requireNonNull(queryContexts);
        this.request = Objects.requireNonNull(request);
        this.recording = Objects.requireNonNull(recording);
    }

    /// Resolves which objects the current request may address and records it for the ACL log.
    public <Q> ResolvedObjectAuthorization<Q> resolve() {
        ResolvedQueryRequestContext queryContext = this.queryContexts.resolve();
        Object value = this.request.getAttribute(AuthorizationContext.ATTRIBUTE);
        if (!(value instanceof AuthorizationContext context)) {
            throw new IllegalStateException("authorization context is missing for object access");
        }
        this.recording.object(this.request, queryContext.schema(), queryContext.queryContext());
        return this.authorize(context, queryContext);
    }

    /// Resolves which objects another operation may address, without presenting it as the access of this request.
    ///
    /// @param context the request authorization already granted for that operation
    public <Q> ResolvedObjectAuthorization<Q> resolve(AuthorizationContext context) {
        return this.authorize(context, this.queryContexts.resolve());
    }

    /// Resolves which objects an operation of another route may address, for a handler that acts on part of such an object.
    ///
    /// @param context the request authorization already granted for that operation
    /// @param operation the query operation of that route
    public <Q> ResolvedObjectAuthorization<Q> resolve(AuthorizationContext context, String operation) {
        AuthorizationEvidence evidence = Objects.requireNonNull(context.evidence());
        return this.authorize(context, this.queryContexts.resolveOperation(operation, evidence.fields()));
    }

    private <Q> ResolvedObjectAuthorization<Q> authorize(
        AuthorizationContext context,
        ResolvedQueryRequestContext queryContext
    ) {
        ObjectAuthorizationPredicate<Q> predicate = this.authorization.authorize(
            context,
            queryContext.schema(),
            queryContext.queryContext()
        );
        return new ResolvedObjectAuthorization<>(predicate, queryContext.queryContext());
    }
}
