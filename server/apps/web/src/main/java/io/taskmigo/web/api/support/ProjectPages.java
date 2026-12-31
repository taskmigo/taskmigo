package io.taskmigo.web.api.support;

import io.taskmigo.authorization.request.AuthorizationRequest;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;

/// The reads that open the pages of one Project.
public final class ProjectPages {

    /// Reading any of these lets a User open the Project.
    public static final List<AuthorizationRequest> ANY = reads(
        "/api/v0/tickets",
        "/api/v0/ticket-types",
        "/api/v0/ticket-fields",
        "/api/v0/project-members",
        "/api/v0/groups",
        "/api/v0/roles",
        "/api/v0/statements"
    );

    /// Reading any of these shows the keys of the custom Fields of the Project.
    public static final List<AuthorizationRequest> WITH_FIELDS = reads(
        "/api/v0/tickets",
        "/api/v0/ticket-types",
        "/api/v0/ticket-fields"
    );

    private ProjectPages() {}

    private static List<AuthorizationRequest> reads(String... paths) {
        return Stream.of(paths)
            .map(path -> new AuthorizationRequest("GET", path, Map.of()))
            .toList();
    }
}
