package io.taskmigo.web.api.support;

import io.taskmigo.authorization.request.AuthorizationRequest;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;

/// The reads that open the pages of one Organization.
public final class OrganizationPages {

    /// Reading any of these lets a User open the Organization.
    public static final List<AuthorizationRequest> ANY = reads(
        "/api/v0/tickets",
        "/api/v0/ticket-types",
        "/api/v0/ticket-fields",
        "/api/v0/projects",
        "/api/v0/groups",
        "/api/v0/roles",
        "/api/v0/statements",
        "/api/v0/organization-people"
    );

    /// Reading any of these shows the keys of the custom Fields of the Organization.
    public static final List<AuthorizationRequest> WITH_FIELDS = reads(
        "/api/v0/tickets",
        "/api/v0/ticket-types",
        "/api/v0/ticket-fields"
    );

    private OrganizationPages() {}

    private static List<AuthorizationRequest> reads(String... paths) {
        return Stream.of(paths)
            .map(path -> new AuthorizationRequest("GET", path, Map.of()))
            .toList();
    }
}
