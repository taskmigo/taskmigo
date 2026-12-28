package io.taskmigo.authorization.request.application.api;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.AuthorizationRequest;
import java.util.Collection;
import java.util.List;

/// Finds where a User has access, for example to offer only Organizations in which they can do something.
public interface AccessibleScopes {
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
}
