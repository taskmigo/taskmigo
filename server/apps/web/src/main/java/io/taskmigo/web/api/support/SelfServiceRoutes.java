package io.taskmigo.web.api.support;

import java.util.Set;

/// Routes that answer every signed-in User about themselves, whatever Statements say: their settings and the
/// Organizations that they can open.
public final class SelfServiceRoutes {

    private static final Set<String> PATHS = Set.of(
        "/api/v0/me/organizations",
        "/api/v0/me/settings",
        "/api/v0/me/settings/time-zones"
    );

    private SelfServiceRoutes() {}

    /// Returns whether the request path or route path is one of these routes.
    public static boolean contains(String path) {
        return PATHS.contains(path);
    }
}
