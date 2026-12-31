package io.taskmigo.authorization.request.application.api;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.request.AuthorizationContext;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.AuthorizationRequest;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/// Finds where a User has access, for example to offer only Organizations in which they can do something.
public interface AccessibleScopes {
    /// Returns the access scopes of one type that can be among the answers for this User, so that a caller with many of
    /// them loads only these. Null when every access scope of the type can be.
    ///
    /// @param requests the requests that the caller will pass to [#among]
    @Nullable
    Set<UUID> candidates(
        AccessScope.Type type,
        AuthorizationPrincipal principal,
        Collection<AuthorizationRequest> requests
    );

    /// Returns the access scopes in which the User may make at least one of the requests, in the given order.
    ///
    /// Each answer is the decision that the request itself would get there at this moment. It gives no access.
    ///
    /// @param requests requests without a body; their own access scope does not matter
    List<AccessScope> among(
        Collection<AccessScope> candidates,
        AuthorizationPrincipal principal,
        Collection<AuthorizationRequest> requests
    );

    /// Returns the access scopes in which the User may make the request, in the given order, each with the context of
    /// that decision, from which the Object conditions of the same operation follow. The Statements are read once.
    ///
    /// @param request a request without a body; its own access scope does not matter
    Map<AccessScope, AuthorizationContext> granted(
        Collection<AccessScope> candidates,
        AuthorizationPrincipal principal,
        AuthorizationRequest request
    );
}
