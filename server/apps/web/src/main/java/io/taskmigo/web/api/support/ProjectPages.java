package io.taskmigo.web.api.support;

import io.taskmigo.authorization.request.AuthorizationRequest;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;

/// The reads that open the pages of one Project.
public final class ProjectPages {

    /// Reading any of these lets a User open the Project.
    public static final List<AuthorizationRequest> ANY = Stream.of(
        "/api/v0/project-members",
        "/api/v0/groups",
        "/api/v0/roles",
        "/api/v0/statements"
    )
        .map(path -> new AuthorizationRequest("GET", path, Map.of()))
        .toList();

    private ProjectPages() {}
}
