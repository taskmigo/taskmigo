package io.taskmigo.authorization.request;

import java.util.Map;

/// Carries the already available HTTP request values used by Request Authorization.
public record AuthorizationRequest(
    String method,
    String path,
    Map<String, String> pathVariables,
    RequestBodyReader body
) {
    public AuthorizationRequest {
        pathVariables = Map.copyOf(pathVariables);
    }

    /// Creates a request without a body.
    public AuthorizationRequest(String method, String path, Map<String, String> pathVariables) {
        this(method, path, pathVariables, RequestBodyReader.EMPTY);
    }

    /// Returns the same request with another way to read its body.
    public AuthorizationRequest withBody(RequestBodyReader other) {
        return new AuthorizationRequest(this.method, this.path, this.pathVariables, other);
    }
}
