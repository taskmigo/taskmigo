package io.taskmigo.authorization.request;

import io.taskmigo.authorization.core.AccessScope;
import java.util.Map;

/// Carries the already available HTTP request values used by Request Authorization.
///
/// @param accessScope the access scope in which the request is decided; whoever builds the request checked that it exists
public record AuthorizationRequest(
    AccessScope accessScope,
    String method,
    String path,
    Map<String, String> pathVariables,
    RequestBodyReader body
) {
    public AuthorizationRequest {
        pathVariables = Map.copyOf(pathVariables);
    }

    /// Creates a request that is decided in the Instance.
    public AuthorizationRequest(String method, String path, Map<String, String> pathVariables, RequestBodyReader body) {
        this(AccessScope.INSTANCE, method, path, pathVariables, body);
    }

    /// Creates a request without a body that is decided in the Instance.
    public AuthorizationRequest(String method, String path, Map<String, String> pathVariables) {
        this(method, path, pathVariables, RequestBodyReader.EMPTY);
    }

    /// Returns the same request with another way to read its body.
    public AuthorizationRequest withBody(RequestBodyReader other) {
        return new AuthorizationRequest(this.accessScope, this.method, this.path, this.pathVariables, other);
    }

    /// Returns the same request decided in another access scope.
    public AuthorizationRequest in(AccessScope other) {
        return new AuthorizationRequest(other, this.method, this.path, this.pathVariables, this.body);
    }
}
