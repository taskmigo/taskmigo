package io.taskmigo.web.request;

import jakarta.servlet.http.HttpServletRequest;
import java.util.UUID;

/// Gives every request one identifier that a user can send to an administrator.
///
/// The servlet container's own identifier is a counter that restarts with the process, and one sent by the caller could
/// be repeated, so neither is used.
public final class RequestIds {

    /// The response header that carries the identifier.
    public static final String HEADER = "X-Request-Id";
    private static final String ATTRIBUTE = RequestIds.class.getName() + ".id";

    private RequestIds() {}

    /// Returns the identifier of the request, assigning it on the first call.
    public static UUID of(HttpServletRequest request) {
        if (request.getAttribute(ATTRIBUTE) instanceof UUID id) {
            return id;
        }
        UUID id = UUID.randomUUID();
        request.setAttribute(ATTRIBUTE, id);
        return id;
    }
}
